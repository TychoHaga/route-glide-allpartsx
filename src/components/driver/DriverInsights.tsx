import React, { useMemo } from 'react';
import { CheckCircle, Clock, Truck } from 'lucide-react';

interface DriverInsightsProps {
  tasks: Array<{ route_id: string; status: string }>;
  routeCount: number;
}

const DriverInsights: React.FC<DriverInsightsProps> = ({ tasks, routeCount }) => {
  const stats = useMemo(() => {
    const pending = tasks.filter(t => t.status === 'pending').length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const total = pending + completed;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
    const estimatedMinutes = pending * 8; // 8 min average per stop
    return { pending, completed, total, progress, estimatedMinutes };
  }, [tasks]);

  if (stats.total === 0) return null;

  const circumference = 2 * Math.PI * 28; // radius 28
  const strokeDasharray = `${(stats.progress / 100) * circumference} ${circumference}`;

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
      {/* Progress Ring */}
      <div className="relative h-14 w-14 flex-shrink-0">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="28" fill="none" stroke="hsl(var(--muted))" strokeWidth="4" />
          <circle
            cx="32" cy="32" r="28" fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">
          {stats.progress}%
        </span>
      </div>

      {/* Stats */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold text-foreground">{stats.completed}</span>
          <span className="text-xs text-muted-foreground">/ {stats.total} stops</span>
        </div>
        <div className="flex items-center gap-3 mt-0.5">
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3" />
            ± {stats.estimatedMinutes} min
          </span>
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Truck className="h-3 w-3" />
            {routeCount} route{routeCount !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Completed badge */}
      {stats.pending === 0 && stats.total > 0 && (
        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10">
          <CheckCircle className="h-3.5 w-3.5 text-primary" />
          <span className="text-[11px] font-medium text-primary">Klaar!</span>
        </div>
      )}
    </div>
  );
};

export default DriverInsights;
