import React, { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Info } from 'lucide-react';
import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, Legend, ReferenceLine,
} from 'recharts';
import type { ETAScatterPoint } from '@/hooks/useRouteInsights';

interface Props {
  points: ETAScatterPoint[];
}

const PALETTE = [
  'hsl(var(--primary))',
  'hsl(160 70% 45%)',
  'hsl(35 90% 55%)',
  'hsl(280 65% 60%)',
  'hsl(0 70% 55%)',
  'hsl(200 70% 50%)',
  'hsl(330 70% 55%)',
];

export const ETAScatterPlot: React.FC<Props> = ({ points }) => {
  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; data: { x: number; y: number }[] }>();
    for (const p of points) {
      if (!map.has(p.driverId)) map.set(p.driverId, { name: p.driverName, data: [] });
      map.get(p.driverId)!.data.push({ x: p.predictedMinutes, y: p.actualMinutes });
    }
    return Array.from(map.entries()).map(([id, v], i) => ({
      id,
      name: v.name,
      data: v.data,
      color: PALETTE[i % PALETTE.length],
    }));
  }, [points]);

  const maxVal = useMemo(() => {
    const m = Math.max(60, ...points.map(p => Math.max(p.predictedMinutes, p.actualMinutes)));
    return Math.ceil(m / 30) * 30;
  }, [points]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          ETA Voorspelling vs. Werkelijkheid
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-xs">
                Elk punt is één stop. Op de diagonaal = perfecte voorspelling. Boven de lijn = chauffeur was te laat,
                onder = te vroeg. Per chauffeur een eigen kleur.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
        <CardDescription>Minuten sinds routestart — voorspeld (x) vs. werkelijk (y)</CardDescription>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nog geen ETA-vergelijkingen beschikbaar.</p>
        ) : (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ left: 10, right: 20, top: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  type="number"
                  dataKey="x"
                  domain={[0, maxVal]}
                  name="Voorspeld"
                  unit=" min"
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  domain={[0, maxVal]}
                  name="Werkelijk"
                  unit=" min"
                  tick={{ fontSize: 11 }}
                />
                <ReferenceLine
                  segment={[{ x: 0, y: 0 }, { x: maxVal, y: maxVal }]}
                  stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="4 4"
                />
                <RTooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{ background: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }}
                  formatter={(v: number, n: string) => [`${Math.round(v)} min`, n === 'x' ? 'Voorspeld' : 'Werkelijk']}
                />
                <Legend />
                {grouped.map((g) => (
                  <Scatter key={g.id} name={g.name} data={g.data} fill={g.color} />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
