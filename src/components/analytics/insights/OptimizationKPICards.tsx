import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Info, MapPin, Clock, Target, Route as RouteIcon } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip as RTooltip, CartesianGrid, Legend } from 'recharts';
import type { DailySavings, OptimizationKPIs, RoutePotential } from '@/hooks/useRouteInsights';

interface Props {
  kpis: OptimizationKPIs;
  daily: DailySavings[];
  topRoutes: RoutePotential[];
}

const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}> = ({ icon, label, value, hint }) => (
  <Card>
    <CardContent className="pt-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs text-muted-foreground flex items-center gap-1">
            {icon} {label}
          </div>
          <div className="text-2xl font-bold mt-1">{value}</div>
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger>
            <TooltipContent className="max-w-xs">{hint}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </CardContent>
  </Card>
);

export const OptimizationKPICards: React.FC<Props> = ({ kpis, daily, topRoutes }) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={<MapPin className="h-3 w-3" />}
          label="Km bespaard"
          value={`${kpis.kmSaved.toFixed(1)} km`}
          hint="Totaal verschil tussen geplande en werkelijk gereden afstand."
        />
        <KpiCard
          icon={<Clock className="h-3 w-3" />}
          label="Tijd bespaard"
          value={`${Math.round(kpis.minutesSaved)} min`}
          hint="Totaal verschil tussen geplande en werkelijke routeduur."
        />
        <KpiCard
          icon={<Target className="h-3 w-3" />}
          label="Volgorde-naleving"
          value={`${Math.round(kpis.orderAdherencePct)}%`}
          hint="Aandeel routes waarbij werkelijke duur binnen 110% van de geplande duur bleef."
        />
        <KpiCard
          icon={<RouteIcon className="h-3 w-3" />}
          label="Routes"
          value={`${kpis.totalRoutes}`}
          hint="Aantal routes met prestatiedata in deze periode."
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dagelijkse besparing</CardTitle>
          <CardDescription>Bespaarde km en minuten per dag</CardDescription>
        </CardHeader>
        <CardContent>
          {daily.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen data beschikbaar.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={daily}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RTooltip contentStyle={{ background: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }} />
                  <Legend />
                  <Line type="monotone" dataKey="kmSaved" name="Km bespaard" stroke="hsl(var(--primary))" strokeWidth={2} />
                  <Line type="monotone" dataKey="minutesSaved" name="Min bespaard" stroke="hsl(160 70% 45%)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top routes met optimalisatie-potentie</CardTitle>
          <CardDescription>Routes waar werkelijke duur het meest afwijkt van de planning</CardDescription>
        </CardHeader>
        <CardContent>
          {topRoutes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen data beschikbaar.</p>
          ) : (
            <div className="space-y-2">
              {topRoutes.map((r) => (
                <div key={r.routeId} className="flex items-center justify-between p-2 rounded border bg-card">
                  <div className="font-medium text-sm">{r.routeName}</div>
                  <div className="text-xs text-muted-foreground flex gap-3">
                    <span>Gepland: {Math.round(r.plannedMinutes)} min</span>
                    <span>Werkelijk: {Math.round(r.actualMinutes)} min</span>
                    <span className={r.deviationMinutes > 0 ? 'text-destructive font-semibold' : 'text-green-600 font-semibold'}>
                      {r.deviationMinutes >= 0 ? '+' : ''}{Math.round(r.deviationMinutes)} min
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
