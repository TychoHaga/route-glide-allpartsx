import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { geocodeAddress, calculateDistance, sortCustomersByGeographicFlow } from '@/utils/geocoding';
import { getBatchLearnedStopTimes } from '@/utils/learnedStopTimes';

interface RouteTimeEstimate {
  totalMinutes: number;
  serviceMinutes: number;
  travelMinutes: number;
  confidence: 'low' | 'medium' | 'high';
  formattedTime: string;
}

interface UseRouteTimeCalculationProps {
  user: any;
  companyId?: string;
}

export const useRouteTimeCalculation = ({ user, companyId }: UseRouteTimeCalculationProps) => {
  const [companyDepotCoords, setCompanyDepotCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [companyAddress, setCompanyAddress] = useState<string | null>(null);

  // Fetch and cache company depot coordinates
  useEffect(() => {
    const fetchCompanyDepot = async () => {
      if (!user || !companyId) return;
      
      try {
        // Get company address
        const { data: company } = await supabase
          .from('companies')
          .select('address')
          .eq('id', companyId)
          .single();

        if (!company?.address) return;

        setCompanyAddress(company.address);

        // Geocode the address
        const coords = await geocodeAddress(company.address);
        if (coords) {
          setCompanyDepotCoords(coords);
        }
      } catch (error) {
        console.error('Error fetching company depot:', error);
      }
    };

    fetchCompanyDepot();
  }, [user, companyId]);

  const calculateRouteTime = async (
    routeId: string, 
    customers: any[], 
    tasks: any[]
  ): Promise<RouteTimeEstimate> => {
    const pendingCustomers = customers.filter(customer =>
      tasks.some(task => 
        task.customer_id === customer.id && 
        task.route_id === routeId && 
        task.status === 'pending'
      )
    );

    if (pendingCustomers.length === 0) {
      return {
        totalMinutes: 0,
        serviceMinutes: 0,
        travelMinutes: 0,
        confidence: 'high',
        formattedTime: '0 min'
      };
    }

    // Service time: Learned stop times per customer (default 5 min)
    let serviceMinutes = 0;
    
    try {
      // Haal learned stop times op in batch (veel efficiënter!)
      const entities = pendingCustomers.map(c => ({
        id: c.id,
        type: 'customer' as const
      }));

      const learnedTimes = await getBatchLearnedStopTimes(entities);

      for (const customer of pendingCustomers) {
        const learned = learnedTimes.get(customer.id);
        serviceMinutes += learned?.avgMinutes || 5;
      }
    } catch (error) {
      console.error('Error calculating learned stop times, using defaults:', error);
      // Fallback to 5 minutes per customer
      serviceMinutes = pendingCustomers.length * 5;
    }
    
    let travelMinutes = 0;
    let confidence: 'low' | 'medium' | 'high' = 'low';

    try {
      // If we have depot coordinates, calculate real travel time
      if (companyDepotCoords) {
        // Get coordinates for all customers
        const customersWithCoords = [];
        for (const customer of pendingCustomers) {
          const coords = await geocodeAddress(customer.address);
          if (coords) {
            customersWithCoords.push({
              ...customer,
              coords,
              distanceFromDepot: calculateDistance(
                companyDepotCoords.lat, 
                companyDepotCoords.lng, 
                coords.lat, 
                coords.lng
              )
            });
          }
        }

        if (customersWithCoords.length > 0) {
          // Sort customers by geographic flow with importance weighting
          const sortedCustomers = await sortCustomersByGeographicFlow(customersWithCoords, companyDepotCoords);
          
          let totalDistance = 0;
          
          // Distance from depot to first customer
          if (sortedCustomers[0]?.coords) {
            totalDistance += calculateDistance(
              companyDepotCoords.lat, 
              companyDepotCoords.lng,
              sortedCustomers[0].coords.lat, 
              sortedCustomers[0].coords.lng
            );
          }

          // Distance between customers
          for (let i = 0; i < sortedCustomers.length - 1; i++) {
            const current = sortedCustomers[i];
            const next = sortedCustomers[i + 1];
            if (current?.coords && next?.coords) {
              totalDistance += calculateDistance(
                current.coords.lat,
                current.coords.lng,
                next.coords.lat,
                next.coords.lng
              );
            }
          }

          // Distance from last customer back to depot
          const lastCustomer = sortedCustomers[sortedCustomers.length - 1];
          if (lastCustomer?.coords) {
            totalDistance += calculateDistance(
              lastCustomer.coords.lat,
              lastCustomer.coords.lng,
              companyDepotCoords.lat,
              companyDepotCoords.lng
            );
          }

          // Convert distance to time (assuming average 30 km/h in city traffic)
          travelMinutes = Math.round((totalDistance / 30) * 60);
          confidence = customersWithCoords.length === pendingCustomers.length ? 'high' : 'medium';
        } else {
          // Fallback: estimate based on number of customers
          travelMinutes = Math.max(10, pendingCustomers.length * 3);
          confidence = 'low';
        }
      } else {
        // Fallback: estimate based on number of customers
        travelMinutes = Math.max(10, pendingCustomers.length * 3);
        confidence = 'low';
      }
    } catch (error) {
      console.error('Error calculating route time:', error);
      // Fallback calculation
      travelMinutes = Math.max(10, pendingCustomers.length * 3);
      confidence = 'low';
    }

    const totalMinutes = serviceMinutes + travelMinutes;
    const confidenceIndicator = confidence === 'high' ? '' : confidence === 'medium' ? '~' : '±';
    
    return {
      totalMinutes,
      serviceMinutes,
      travelMinutes,
      confidence,
      formattedTime: `${confidenceIndicator}${totalMinutes} min (reistijd: ${travelMinutes} min, service: ${serviceMinutes} min)`
    };
  };

  return {
    calculateRouteTime,
    companyDepotCoords,
    companyAddress,
    isReady: !!companyDepotCoords
  };
};