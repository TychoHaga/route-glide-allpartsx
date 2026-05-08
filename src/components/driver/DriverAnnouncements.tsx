import React, { useState, useEffect } from 'react';
import { AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: string;
}

const DriverAnnouncements: React.FC = () => {
  const { user } = useSimpleAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.company_id) return;

    const fetch = async () => {
      const now = new Date().toISOString();
      const { data } = await supabase
        .from('driver_announcements')
        .select('id, title, message, priority')
        .eq('company_id', user.company_id)
        .eq('is_active', true)
        .lte('starts_at', now)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .in('target_audience', ['drivers', 'all'])
        .order('priority', { ascending: true });
      setAnnouncements(data || []);
    };

    fetch();

    const channel = supabase
      .channel(`driver-announcements-${user.company_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_announcements' }, () => fetch())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.company_id]);

  const visible = announcements.filter(a => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  const getStyle = (priority: string) => {
    switch (priority) {
      case 'urgent': return { bg: 'bg-destructive/10 border-destructive/30', icon: <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" /> };
      case 'warning': return { bg: 'bg-yellow-500/10 border-yellow-500/30', icon: <AlertTriangle className="h-4 w-4 text-yellow-600 flex-shrink-0" /> };
      default: return { bg: 'bg-blue-500/10 border-blue-500/30', icon: <Info className="h-4 w-4 text-blue-500 flex-shrink-0" /> };
    }
  };

  return (
    <div className="space-y-2">
      {visible.map(a => {
        const style = getStyle(a.priority);
        return (
          <div key={a.id} className={`flex items-start gap-2 p-3 rounded-lg border ${style.bg}`}>
            {style.icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{a.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{a.message}</p>
            </div>
            <button onClick={() => setDismissed(prev => new Set(prev).add(a.id))} className="p-0.5 rounded hover:bg-background/50 flex-shrink-0">
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default DriverAnnouncements;
