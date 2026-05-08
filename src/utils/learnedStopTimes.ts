import { supabase } from '@/integrations/supabase/client';

interface LearnedStopTime {
  entityId: string;
  avgMinutes: number;
  visitCount: number;
  confidence: 'low' | 'medium' | 'high';
}

/**
 * Batch versie: haal learned stop times op voor meerdere entities tegelijk
 * Veel efficiënter dan individuele calls!
 */
export const getBatchLearnedStopTimes = async (
  entities: Array<{ id: string; type: 'customer' | 'supplier' }>,
  lookbackDays = 90
): Promise<Map<string, LearnedStopTime>> => {
  const result = new Map<string, LearnedStopTime>();
  
  if (entities.length === 0) return result;

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - lookbackDays);
    const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

    const customerIds = entities.filter(e => e.type === 'customer').map(e => e.id);
    const supplierIds = entities.filter(e => e.type === 'supplier').map(e => e.id);

    // Query voor customers
    if (customerIds.length > 0) {
      const { data: customerData } = await supabase
        .from('customer_visit_history')
        .select('customer_id, actual_time_minutes')
        .in('customer_id', customerIds)
        .gte('visit_date', cutoffDateStr)
        .not('actual_time_minutes', 'is', null);

      if (customerData) {
        // Groepeer per customer en bereken gemiddelde
        const grouped = customerData.reduce((acc, row) => {
          const id = row.customer_id!;
          if (!acc[id]) acc[id] = [];
          acc[id].push(row.actual_time_minutes!);
          return acc;
        }, {} as Record<string, number[]>);

        for (const [entityId, times] of Object.entries(grouped)) {
          const validTimes = times.filter(t => t > 0 && t <= 60);
          const avgMinutes = validTimes.length > 0
            ? Math.round(validTimes.reduce((sum, t) => sum + t, 0) / validTimes.length)
            : 5;

          result.set(entityId, {
            entityId,
            avgMinutes: Math.max(2, Math.min(avgMinutes, 30)),
            visitCount: validTimes.length,
            confidence: validTimes.length >= 10 ? 'high' : validTimes.length >= 5 ? 'medium' : 'low'
          });
        }
      }
    }

    // Query voor suppliers
    if (supplierIds.length > 0) {
      const { data: supplierData } = await supabase
        .from('customer_visit_history')
        .select('supplier_id, actual_time_minutes')
        .in('supplier_id', supplierIds)
        .gte('visit_date', cutoffDateStr)
        .not('actual_time_minutes', 'is', null);

      if (supplierData) {
        const grouped = supplierData.reduce((acc, row) => {
          const id = row.supplier_id!;
          if (!acc[id]) acc[id] = [];
          acc[id].push(row.actual_time_minutes!);
          return acc;
        }, {} as Record<string, number[]>);

        for (const [entityId, times] of Object.entries(grouped)) {
          const validTimes = times.filter(t => t > 0 && t <= 60);
          const avgMinutes = validTimes.length > 0
            ? Math.round(validTimes.reduce((sum, t) => sum + t, 0) / validTimes.length)
            : 5;

          result.set(entityId, {
            entityId,
            avgMinutes: Math.max(2, Math.min(avgMinutes, 30)),
            visitCount: validTimes.length,
            confidence: validTimes.length >= 10 ? 'high' : validTimes.length >= 5 ? 'medium' : 'low'
          });
        }
      }
    }

    // Vul defaults in voor entities zonder data
    for (const entity of entities) {
      if (!result.has(entity.id)) {
        result.set(entity.id, {
          entityId: entity.id,
          avgMinutes: 5,
          visitCount: 0,
          confidence: 'low'
        });
      }
    }

    return result;

  } catch (error) {
    console.error('Error getting batch learned stop times:', error);
    // Return defaults voor alle entities
    entities.forEach(e => {
      result.set(e.id, {
        entityId: e.id,
        avgMinutes: 5,
        visitCount: 0,
        confidence: 'low'
      });
    });
    return result;
  }
};

/**
 * Haalt de geleerde gemiddelde stoptijd op voor een enkele customer/supplier
 */
export const getLearnedStopTime = async (
  entityId: string,
  entityType: 'customer' | 'supplier',
  lookbackDays = 90
): Promise<LearnedStopTime> => {
  const result = await getBatchLearnedStopTimes([{ id: entityId, type: entityType }], lookbackDays);
  return result.get(entityId) || {
    entityId,
    avgMinutes: 5,
    visitCount: 0,
    confidence: 'low'
  };
};
