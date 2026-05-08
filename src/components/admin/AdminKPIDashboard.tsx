
import React, { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  CheckCircle, Clock, Truck, AlertTriangle, 
  Users, Route, ArrowRight, Activity, 
  RotateCcw, Timer, Package
} from 'lucide-react';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { format, formatDistanceToNow, subDays } from 'date-fns';
import { nl } from 'date-fns/locale';

interface AdminKPIDashboardProps {
  onNavigate: (tab: string) => void;
}

const AdminKPIDashboard: React.FC<AdminKPIDashboardProps> = ({ onNavigate }) => {
  const { user } = useSimpleAuth();
  const { tasks, routes, customers, returns } = useSupabaseData();

  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Goedemorgen';
    if (hour < 18) return 'Goedemiddag';
    return 'Goedenavond';
  }, []);

  const stats = useMemo(() => {
    const pendingTasks = tasks.filter(t => t.status === 'pending');
    const completedToday = tasks.filter(t => t.status === 'completed' && t.completed_at?.startsWith(today));
    const completedYesterday = tasks.filter(t => t.status === 'completed' && t.completed_at?.startsWith(yesterday));
    const activeRoutes = routes.filter(r => r.is_active);
    const pendingReturns = returns.filter(r => r.status === 'pending');
    const activeCustomers = customers.filter(c => c.is_active);
    
    const completionRate = tasks.length > 0 
      ? Math.round((completedToday.length / Math.max(pendingTasks.length + completedToday.length, 1)) * 100) 
      : 0;

    const yesterdayRate = tasks.length > 0
      ? Math.round((completedYesterday.length / Math.max(completedYesterday.length + pendingTasks.length, 1)) * 100)
      : 0;

    return {
      pendingTasks: pendingTasks.length,
      completedToday: completedToday.length,
      completedYesterday: completedYesterday.length,
      activeRoutes: activeRoutes.length,
      pendingReturns: pendingReturns.length,
      activeCustomers: activeCustomers.length,
      completionRate,
      yesterdayRate,
      trendUp: completedToday.length >= completedYesterday.length,
    };
  }, [tasks, routes, customers, returns, today, yesterday]);

  const recentActivity = useMemo(() => {
    const recentCompleted = tasks
      .filter(t => t.status === 'completed' && t.completed_at)
      .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime())
      .slice(0, 5);

    return recentCompleted.map(task => {
      const customer = customers.find(c => c.id === task.customer_id);
      const route = routes.find(r => r.id === task.route_id);
      return {
        id: task.id,
        customerName: customer?.name || 'Onbekend',
        routeName: route?.name || '',
        completedAt: task.completed_at!,
      };
    });
  }, [tasks, customers, routes]);

  const alerts = useMemo(() => {
    const items: { type: 'warning' | 'info'; message: string; action?: string }[] = [];
    
    if (stats.pendingReturns > 0) {
      items.push({ 
        type: 'warning', 
        message: `${stats.pendingReturns} retour${stats.pendingReturns !== 1 ? 'en' : ''} wacht${stats.pendingReturns !== 1 ? 'en' : ''} op verwerking`,
        action: 'returns'
      });
    }
    
    if (stats.pendingTasks > 20) {
      items.push({ 
        type: 'info', 
        message: `${stats.pendingTasks} openstaande taken`,
        action: 'tasks'
      });
    }

    return items;
  }, [stats]);

  const quickActions = [
    { label: 'Klanten', icon: Users, tab: 'customers', color: 'bg-primary/10 text-primary' },
    { label: 'Routes', icon: Route, tab: 'routes', color: 'bg-success/10 text-success' },
    { label: 'Taken', icon: CheckCircle, tab: 'tasks', color: 'bg-warning/10 text-warning' },
    { label: 'Chauffeurs', icon: Truck, tab: 'driver-view', color: 'bg-info/10 text-info' },
    { label: 'Retouren', icon: RotateCcw, tab: 'returns', color: 'bg-destructive/10 text-destructive' },
    { label: 'Tijd', icon: Timer, tab: 'time-entries', color: 'bg-accent text-accent-foreground' },
  ];

  const hasNoData = stats.pendingTasks === 0 && stats.completedToday === 0 && stats.activeRoutes === 0;

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* Greeting */}
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-foreground font-heading">
          {greeting}, {user?.name?.split(' ')[0] || 'Admin'}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {format(new Date(), "EEEE d MMMM", { locale: nl })}
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-4">
        <KPICard
          title="Voltooid"
          value={stats.completedToday}
          icon={CheckCircle}
          trend={stats.trendUp ? `↑ ${stats.completionRate}%` : `↓ ${stats.completionRate}%`}
          trendPositive={stats.trendUp}
          color="text-success"
          bgColor="bg-success/10"
        />
        <KPICard
          title="Openstaand"
          value={stats.pendingTasks}
          icon={Clock}
          color="text-warning"
          bgColor="bg-warning/10"
        />
        <KPICard
          title="Routes"
          value={stats.activeRoutes}
          icon={Route}
          color="text-primary"
          bgColor="bg-primary/10"
        />
        <KPICard
          title="Klanten"
          value={stats.activeCustomers}
          icon={Users}
          color="text-info"
          bgColor="bg-info/10"
        />
      </div>

      {/* Completion Progress */}
      <Card className="border-0 shadow-sm overflow-hidden" style={{ background: 'var(--gradient-primary)' }}>
        <CardContent className="p-4 md:p-5">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <p className="text-xs md:text-sm font-medium text-white/80">Voortgang Vandaag</p>
              <p className="text-2xl md:text-3xl font-bold text-white">{stats.completionRate}%</p>
              <p className="text-xs text-white/60">
                {stats.completedToday}/{stats.completedToday + stats.pendingTasks} taken
                {stats.completedYesterday > 0 && (
                  <span className="ml-1">· gisteren {stats.completedYesterday}</span>
                )}
              </p>
            </div>
            <div className="relative h-16 w-16 md:h-20 md:w-20 flex-shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="8" />
                <circle 
                  cx="50" cy="50" r="40" fill="none" stroke="white" strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${stats.completionRate * 2.51} 251`}
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Activity className="h-5 w-5 md:h-6 md:w-6 text-white" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Empty state hint */}
      {hasNoData && (
        <Card className="border-dashed border-2 border-muted-foreground/20">
          <CardContent className="py-8 flex flex-col items-center text-center gap-2">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
              <Package className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">Nog geen data vandaag</p>
            <p className="text-xs text-muted-foreground max-w-[240px]">
              Voeg klanten en routes toe om je dashboard te vullen
            </p>
            <button 
              onClick={() => onNavigate('customers')}
              className="text-xs text-primary font-medium mt-1 hover:underline"
            >
              Eerste klant toevoegen →
            </button>
          </CardContent>
        </Card>
      )}

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert, i) => (
            <Card 
              key={i} 
              className={`border cursor-pointer transition-colors active:scale-[0.99] touch-manipulation ${
                alert.type === 'warning' ? 'border-warning/30 bg-warning/5' : 'border-info/30 bg-info/5'
              }`}
              onClick={() => alert.action && onNavigate(alert.action)}
            >
              <CardContent className="p-3 flex items-center gap-3">
                <AlertTriangle className={`h-4 w-4 flex-shrink-0 ${
                  alert.type === 'warning' ? 'text-warning' : 'text-info'
                }`} />
                <p className="text-xs md:text-sm flex-1">{alert.message}</p>
                <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">Snelle Acties</h3>
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
          {quickActions.map((action) => (
            <button 
              key={action.tab}
              className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-border bg-card transition-all active:scale-95 touch-manipulation hover:shadow-sm"
              onClick={() => onNavigate(action.tab)}
            >
              <div className={`h-9 w-9 md:h-10 md:w-10 rounded-xl flex items-center justify-center ${action.color}`}>
                <action.icon className="h-4 w-4 md:h-5 md:w-5" />
              </div>
              <span className="text-[11px] md:text-xs font-medium text-foreground">{action.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      {recentActivity.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">Recente Activiteit</h3>
          <Card>
            <CardContent className="p-0 divide-y divide-border">
              {recentActivity.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="h-7 w-7 rounded-full bg-success/10 flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="h-3.5 w-3.5 text-success" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.customerName}</p>
                    <p className="text-[11px] text-muted-foreground">{item.routeName}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground flex-shrink-0">
                    {formatDistanceToNow(new Date(item.completedAt), { addSuffix: true, locale: nl })}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

interface KPICardProps {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  trend?: string;
  trendPositive?: boolean;
  color: string;
  bgColor: string;
}

const KPICard: React.FC<KPICardProps> = ({ title, value, icon: Icon, trend, trendPositive, color, bgColor }) => (
  <Card className="border shadow-sm">
    <CardContent className="p-3 md:p-4">
      <div className="flex items-start justify-between mb-2">
        <div className={`h-8 w-8 md:h-9 md:w-9 rounded-lg flex items-center justify-center ${bgColor}`}>
          <Icon className={`h-3.5 w-3.5 md:h-4 md:w-4 ${color}`} />
        </div>
        {trend && (
          <Badge 
            variant="secondary" 
            className={`text-[10px] px-1.5 py-0 font-medium ${
              trendPositive ? 'text-success' : 'text-warning'
            }`}
          >
            {trend}
          </Badge>
        )}
      </div>
      <p className="text-xl md:text-2xl font-bold text-foreground">{value}</p>
      <p className="text-[11px] md:text-xs text-muted-foreground mt-0.5">{title}</p>
    </CardContent>
  </Card>
);

export default AdminKPIDashboard;
