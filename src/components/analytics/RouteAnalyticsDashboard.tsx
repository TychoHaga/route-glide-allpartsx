import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  Download,
  Target,
  Fuel,
  Clock,
  Users,
  Route,
  Activity,
  CalendarIcon
} from 'lucide-react';
import { useRouteAnalytics } from '@/hooks/useRouteAnalytics';
import { PerformanceCharts } from './PerformanceCharts';
import { DriverEfficiencyTable } from './DriverEfficiencyTable';

export const RouteAnalyticsDashboard: React.FC = () => {
  const {
    kpis,
    driverEfficiency,
    trendData,
    isLoading,
    selectedDateRange,
    setSelectedDateRange,
    generateReport,
    exportData
  } = useRouteAnalytics();

  const [activeTab, setActiveTab] = useState('overview');

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      const blob = await exportData(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `route-analytics-${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const formatPercentage = (value: number) => {
    return `${Math.round(value)}%`;
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR'
    }).format(value);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Route Analytics Dashboard</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4"></div>
                <div className="h-8 bg-muted rounded w-1/2"></div>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Route Analytics Dashboard</h2>
          <p className="text-muted-foreground">
            Inzicht in route prestaties en optimalisatie mogelijkheden
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("justify-start text-left font-normal min-w-[220px]")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(selectedDateRange.from, 'd MMM', { locale: nl })} – {format(selectedDateRange.to, 'd MMM yyyy', { locale: nl })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="range"
                selected={{ from: selectedDateRange.from, to: selectedDateRange.to }}
                onSelect={(range) => {
                  if (range?.from && range?.to) {
                    setSelectedDateRange({ from: range.from, to: range.to });
                  } else if (range?.from) {
                    setSelectedDateRange({ from: range.from, to: range.from });
                  }
                }}
                numberOfMonths={2}
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
          <Button 
            variant="outline"
            onClick={() => handleExport('csv')}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button 
            variant="outline"
            onClick={() => handleExport('json')}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            JSON
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Routes Geoptimaliseerd</CardTitle>
            <Route className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.totalRoutes}</div>
            <p className="text-xs text-muted-foreground">
              {kpis.totalDistanceOptimized} km totaal
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gemiddelde Voltooiing</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPercentage(kpis.averageCompletionRate)}
            </div>
            <div className="flex items-center gap-1">
              {kpis.averageCompletionRate >= 85 ? (
                <TrendingUp className="h-3 w-3 text-emerald-500" />
              ) : (
                <TrendingDown className="h-3 w-3 text-red-500" />
              )}
              <Badge variant={kpis.averageCompletionRate >= 85 ? "default" : "destructive"}>
                {kpis.averageCompletionRate >= 85 ? "Uitstekend" : "Verbetering nodig"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Op Tijd Percentage</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPercentage(kpis.averageOnTimePercentage)}
            </div>
            <p className="text-xs text-muted-foreground">
              {kpis.timeSaved} min bespaard
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Brandstof Efficiëntie</CardTitle>
            <Fuel className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {kpis.averageFuelEfficiency} km/L
            </div>
            <p className="text-xs text-muted-foreground">
              {kpis.fuelSaved}L bespaard
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Savings Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Besparingen Overzicht
            <Badge variant="secondary" className="text-xs font-normal">Geschat</Badge>
          </CardTitle>
          <CardDescription>
            Geschatte besparingen door route optimalisatie (configureerbaar in bedrijfsinstellingen)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-emerald-600">
                {formatCurrency(kpis.costSaved)}
              </div>
              <p className="text-sm text-muted-foreground">Totale kostenbesparing</p>
              <Badge variant="outline" className="mt-1 text-xs">Geschat</Badge>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {kpis.fuelSaved}L
              </div>
              <p className="text-sm text-muted-foreground">Brandstof bespaard</p>
              <Badge variant="outline" className="mt-1 text-xs">Geschat</Badge>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {kpis.timeSaved} min
              </div>
              <p className="text-sm text-muted-foreground">Tijd bespaard</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Analytics Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Overzicht
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Prestatie Grafieken
          </TabsTrigger>
          <TabsTrigger value="drivers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Chauffeur Analyse
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Prestatie Samenvatting</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span>Gemiddelde Voltooiing</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${kpis.averageCompletionRate}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">
                        {formatPercentage(kpis.averageCompletionRate)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span>Op Tijd Percentage</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500 rounded-full transition-all"
                          style={{ width: `${kpis.averageOnTimePercentage}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">
                        {formatPercentage(kpis.averageOnTimePercentage)}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span>Klanttevredenheid</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-green-500 rounded-full transition-all"
                          style={{ width: `${(kpis.averageCustomerSatisfaction / 5) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">
                        {kpis.averageCustomerSatisfaction}/5
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Performers</CardTitle>
                <CardDescription>Best presterende chauffeurs</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {driverEfficiency.slice(0, 5).map((driver, index) => (
                    <div key={driver.driverId} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                          {index + 1}
                        </div>
                        <div>
                          <p className="font-medium">{driver.driverName}</p>
                          <p className="text-sm text-muted-foreground">
                            {driver.totalRoutes} routes
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">
                        {formatPercentage(driver.averageCompletionRate)}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance">
          <PerformanceCharts trendData={trendData} kpis={kpis} />
        </TabsContent>

        <TabsContent value="drivers">
          <DriverEfficiencyTable driverEfficiency={driverEfficiency} />
        </TabsContent>
      </Tabs>
    </div>
  );
};