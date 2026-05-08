import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Calendar, Clock, MapPin, Star, AlertCircle, CheckCircle, Image as ImageIcon } from 'lucide-react';
import { format } from 'date-fns';
import { TaskPhotoGallery } from '@/components/common/TaskPhotoGallery';

interface CustomerHistoryProps {
  customerId: string;
}

interface VisitHistory {
  id: string;
  visit_date: string;
  created_at: string;
  estimated_time_minutes: number | null;
  actual_time_minutes: number | null;
  notes: string | null;
  photos: string[] | null;
  delivery_success: boolean;
  issues: string | null;
  rating: number | null;
}

export const CustomerHistory: React.FC<CustomerHistoryProps> = ({ customerId }) => {
  const [history, setHistory] = useState<VisitHistory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, [customerId]);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('customer_visit_history')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setHistory(data || []);
    } catch (error) {
      console.error('Error fetching customer history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading history...</div>;
  }

  if (history.length === 0) {
    return <div className="text-sm text-muted-foreground">No visit history available</div>;
  }

  const avgTime = history
    .filter(h => h.actual_time_minutes)
    .reduce((sum, h) => sum + (h.actual_time_minutes || 0), 0) / history.length;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Totaal bezoeken</div>
            <div className="text-lg font-bold">{history.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Gem. tijd</div>
            <div className="text-lg font-bold">{Math.round(avgTime)} min</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Success rate</div>
            <div className="text-lg font-bold">
              {Math.round((history.filter(h => h.delivery_success).length / history.length) * 100)}%
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-2">
        {history.map((visit) => (
          <Card key={visit.id} className="dark:bg-card/50">
            <CardContent className="p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="w-3 h-3 text-muted-foreground" />
                    <span>{format(new Date(visit.visit_date), 'dd MMM yyyy')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>Voltooid om {format(new Date(visit.created_at), 'HH:mm')}</span>
                  </div>
                </div>
                
                {visit.delivery_success ? (
                  <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-500" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-orange-600 dark:text-orange-500" />
                )}
              </div>

              {visit.actual_time_minutes && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>{visit.actual_time_minutes} minuten</span>
                </div>
              )}

              {visit.rating && (
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3 h-3 ${
                        i < visit.rating!
                          ? 'fill-yellow-400 text-yellow-400'
                          : 'text-gray-300 dark:text-gray-600'
                      }`}
                    />
                  ))}
                </div>
              )}

              {visit.notes && (
                <div className="text-sm bg-muted dark:bg-muted/30 rounded p-2">
                  {visit.notes}
                </div>
              )}

              {visit.issues && (
                <div className="flex items-start gap-2 text-sm text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 rounded p-2">
                  <AlertCircle className="w-3 h-3 mt-0.5" />
                  <span>{visit.issues}</span>
                </div>
              )}

              {visit.photos && visit.photos.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <ImageIcon className="w-4 h-4" />
                    <span>Foto's ({visit.photos.length})</span>
                  </div>
                  <TaskPhotoGallery
                    refs={visit.photos}
                    alt="Levering foto"
                    thumbClassName="w-24 h-24 rounded-lg object-cover border border-border hover:border-primary transition-colors cursor-pointer"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};