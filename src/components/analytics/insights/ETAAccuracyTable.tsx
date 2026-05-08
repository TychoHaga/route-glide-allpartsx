import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, Cell } from 'recharts';
import type { DriverETAStats } from '@/hooks/useRouteInsights';

interface Props {
  stats: DriverETAStats[];
}

const deviationColor = (absMin: number) => {
  if (absMin < 5) return 'text-green-600 dark:text-green-400';
  if (absMin <= 15) return 'text-orange-500';
  return 'text-destructive';
};

const accuracyBarColor = (acc: number) => {
  if (acc >= 80) return 'hsl(var(--primary))';
  if (acc >= 60) return 'hsl(35 90% 55%)';
  return 'hsl(var(--destructive))';
};

export const ETAAccuracyTable: React.FC<Props> = ({ stats }) => {
  if (stats.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>ETA Accuratesse per Chauffeur</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Nog geen voltooide ritten met ETA-data in deze periode.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              ETA Accuratesse per Chauffeur
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    Percentage stops dat binnen ±10 min van de voorspelde aankomsttijd is geleverd.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </CardTitle>
            <CardDescription>Hoe betrouwbaar zijn de aankomsttijden per chauffeur</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats} layout="vertical" margin={{ left: 20, right: 20 }}>
              <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <YAxis type="category" dataKey="driverName" width={120} tick={{ fontSize: 12 }} />
              <RTooltip
                formatter={(v: number) => [`${Math.round(v)}%`, 'Accuratesse']}
                contentStyle={{ background: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }}
              />
              <Bar dataKey="accuracyScore" radius={[0, 4, 4, 0]}>
                {stats.map((s) => (
                  <Cell key={s.driverId} fill={accuracyBarColor(s.accuracyScore)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-muted-foreground">
              <tr className="text-left">
                <th className="py-2 pr-4">Chauffeur</th>
                <th className="py-2 pr-4 text-right">Stops</th>
                <th className="py-2 pr-4 text-right">Gem. afwijking</th>
                <th className="py-2 pr-4 text-right">Accuratesse</th>
                <th className="py-2 text-right">Trend</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.driverId} className="border-b last:border-0">
                  <td className="py-2 pr-4 font-medium">{s.driverName}</td>
                  <td className="py-2 pr-4 text-right">{s.totalStops}</td>
                  <td className={`py-2 pr-4 text-right font-mono ${deviationColor(s.avgAbsDeviationMinutes)}`}>
                    {s.avgDeviationMinutes >= 0 ? '+' : ''}
                    {s.avgDeviationMinutes.toFixed(1)} min
                  </td>
                  <td className="py-2 pr-4 text-right">
                    <Badge variant={s.accuracyScore >= 80 ? 'default' : s.accuracyScore >= 60 ? 'secondary' : 'destructive'}>
                      {Math.round(s.accuracyScore)}%
                    </Badge>
                  </td>
                  <td className="py-2 text-right">
                    {s.trend === 'up' && <TrendingUp className="h-4 w-4 text-green-600 inline" />}
                    {s.trend === 'down' && <TrendingDown className="h-4 w-4 text-destructive inline" />}
                    {s.trend === 'flat' && <Minus className="h-4 w-4 text-muted-foreground inline" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};
