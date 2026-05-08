import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouteInsights } from '@/hooks/useRouteInsights';
import { ETAAccuracyTable } from './insights/ETAAccuracyTable';
import { OptimizationKPICards } from './insights/OptimizationKPICards';
import { ETAScatterPlot } from './insights/ETAScatterPlot';

interface Props {
  companyId?: string;
}

export const RouteInsightsDashboard: React.FC<Props> = ({ companyId }) => {
  const {
    isLoading, daysBack, setDaysBack,
    driverStats, optimizationKPIs, dailySavings, topPotentialRoutes, scatterPoints, hasData,
  } = useRouteInsights({ companyIdOverride: companyId });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold">Route Insights</h2>
          <p className="text-sm text-muted-foreground">ETA accuratesse en optimalisatie-winst per chauffeur</p>
        </div>
        <Select value={String(daysBack)} onValueChange={(v) => setDaysBack(Number(v))}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Laatste 7 dagen</SelectItem>
            <SelectItem value="30">Laatste 30 dagen</SelectItem>
            <SelectItem value="90">Laatste 90 dagen</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !hasData ? (
        <Card>
          <CardContent className="pt-6 text-center text-sm text-muted-foreground">
            Nog geen voltooide ritten in deze periode. Inzichten verschijnen zodra er data binnenkomt.
          </CardContent>
        </Card>
      ) : (
        <>
          <ETAAccuracyTable stats={driverStats} />
          <OptimizationKPICards
            kpis={optimizationKPIs}
            daily={dailySavings}
            topRoutes={topPotentialRoutes}
          />
          <ETAScatterPlot points={scatterPoints} />
        </>
      )}
    </div>
  );
};
