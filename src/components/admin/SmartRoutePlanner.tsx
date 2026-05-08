import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useSmartRouting } from '@/hooks/useSmartRouting';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/utils/logger';
import { 
  Route, 
  Brain, 
  Zap, 
  TrendingUp, 
  Clock, 
  Fuel, 
  DollarSign, 
  MapPin, 
  Settings,
  Play,
  Save,
  RefreshCw
} from 'lucide-react';

interface SmartRoutePlannerProps {
  className?: string;
}

export const SmartRoutePlanner: React.FC<SmartRoutePlannerProps> = ({ className }) => {
  const { routes, customers } = useSupabaseData();
  const { 
    optimizeRoute, 
    applyOptimization, 
    isOptimizing, 
    lastOptimization 
  } = useSmartRouting();
  const { toast } = useToast();

  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [algorithm, setAlgorithm] = useState<'genetic' | 'greedy' | 'hybrid'>('hybrid');
  const [constraints, setConstraints] = useState({
    maxDuration: '',
    priorityCustomers: [] as string[],
    vehicleCapacity: '',
    timeWindows: [] as { customerId: string; start: string; end: string }[]
  });
  const [weatherData, setWeatherData] = useState({
    temperature: 15,
    precipitation: 0,
    windSpeed: 10
  });
  const [activeTab, setActiveTab] = useState('optimize');

  const selectedRoute = routes.find(r => r.id === selectedRouteId);
  const routeCustomers = selectedRoute ? 
    customers.filter(c => 
      // This would need to be joined with route_customers table in real implementation
      true // Placeholder
    ) : [];

  const handleOptimize = async () => {
    if (!selectedRouteId) {
      toast({
        title: "Geen route geselecteerd",
        description: "Selecteer eerst een route om te optimaliseren.",
        variant: "destructive",
      });
      return;
    }

    try {
      await optimizeRoute({
        routeId: selectedRouteId,
        algorithm,
        constraints: {
          maxDuration: constraints.maxDuration ? parseInt(constraints.maxDuration) : undefined,
          priorityCustomers: constraints.priorityCustomers,
          vehicleCapacity: constraints.vehicleCapacity ? parseInt(constraints.vehicleCapacity) : undefined,
          timeWindows: constraints.timeWindows
        },
        weatherData
      });

      toast({
        title: "Route geoptimaliseerd",
        description: "De AI heeft een nieuwe route-indeling voorgesteld.",
      });
    } catch (error: unknown) {
      toast({
        title: "Optimalisatie mislukt",
        description: getErrorMessage(error) || "Er ging iets mis bij de route optimalisatie.",
        variant: "destructive",
      });
    }
  };

  const handleApplyOptimization = async () => {
    if (!lastOptimization) return;

    try {
      await applyOptimization(selectedRouteId, lastOptimization);
      
      toast({
        title: "Route toegepast",
        description: "De geoptimaliseerde route is nu actief.",
      });

      window.location.reload();
    } catch (error: unknown) {
      toast({
        title: "Toepassen mislukt",
        description: getErrorMessage(error) || "Er ging iets mis bij het toepassen van de route.",
        variant: "destructive",
      });
    }
  };

  const getAlgorithmDescription = (alg: string) => {
    switch (alg) {
      case 'genetic':
        return 'Geavanceerd evolutionair algoritme voor beste resultaten (langzamer)';
      case 'greedy':
        return 'Snelle optimalisatie op basis van afstand en prioriteit';
      case 'hybrid':
        return 'Gebalanceerde aanpak van snelheid en kwaliteit (aanbevolen)';
      default:
        return '';
    }
  };

  return (
    <div className={`space-y-4 sm:space-y-6 mobile-container ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-br from-primary/20 to-primary/10 rounded-lg flex-shrink-0">
            <Route className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold truncate">Smart Route Planner</h1>
            <p className="text-muted-foreground text-sm sm:text-base">AI-gestuurde route optimalisatie</p>
          </div>
        </div>
        <Button 
          onClick={() => window.location.reload()} 
          variant="outline" 
          size="sm"
          className="touch-target w-full sm:w-auto"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Data vernieuwen
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3 h-11 sm:h-10">
          <TabsTrigger value="optimize" className="text-xs sm:text-sm touch-target">Optimaliseren</TabsTrigger>
          <TabsTrigger value="results" className="text-xs sm:text-sm touch-target">Resultaten</TabsTrigger>
          <TabsTrigger value="history" className="text-xs sm:text-sm touch-target">Geschiedenis</TabsTrigger>
        </TabsList>

        <TabsContent value="optimize" className="space-y-4 sm:space-y-6">
          {/* Route Selection */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">Route Selectie</CardTitle>
              <CardDescription className="text-sm">Kies de route die je wilt optimaliseren</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <Label htmlFor="route-select">Route</Label>
                <Select value={selectedRouteId} onValueChange={setSelectedRouteId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecteer een route" />
                  </SelectTrigger>
                  <SelectContent>
                    {routes.map((route) => (
                      <SelectItem key={route.id} value={route.id}>
                        <div className="flex items-center space-x-2">
                          <span>{route.name}</span>
                          {route.is_active && <Badge variant="secondary">Actief</Badge>}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedRoute && (
                <div className="p-4 bg-muted/30 rounded-lg">
                  <h4 className="font-medium text-base sm:text-lg break-words">{selectedRoute.name}</h4>
                  <p className="text-sm text-muted-foreground break-words">{selectedRoute.description}</p>
                  <p className="text-xs text-muted-foreground mt-2 break-words">
                    {routeCustomers.length} klanten • Toegewezen aan: {selectedRoute.assigned_driver_id ? 'Chauffeur' : 'Niet toegewezen'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Algorithm Selection */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">Optimalisatie Algoritme</CardTitle>
              <CardDescription className="text-sm">Kies het AI-algoritme voor route optimalisatie</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <Label htmlFor="algorithm-select">Algoritme</Label>
                <Select value={algorithm} onValueChange={setAlgorithm as any}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hybrid">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <Zap className="h-4 w-4" />
                          <span>Hybride (Aanbevolen)</span>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="genetic">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <Brain className="h-4 w-4" />
                          <span>Genetisch Algoritme</span>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="greedy">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <TrendingUp className="h-4 w-4" />
                          <span>Greedy Optimalisatie</span>
                        </div>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {getAlgorithmDescription(algorithm)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Constraints */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">Beperkingen & Voorkeuren</CardTitle>
              <CardDescription className="text-sm">Stel constraints in voor de optimalisatie</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max-duration" className="text-sm">Max. route duur (minuten)</Label>
                  <Input
                    id="max-duration"
                    type="number"
                    placeholder="480"
                    value={constraints.maxDuration}
                    onChange={(e) => setConstraints(prev => ({ ...prev, maxDuration: e.target.value }))}
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="vehicle-capacity" className="text-sm">Voertuig capaciteit (kg)</Label>
                  <Input
                    id="vehicle-capacity"
                    type="number"
                    placeholder="1000"
                    value={constraints.vehicleCapacity}
                    onChange={(e) => setConstraints(prev => ({ ...prev, vehicleCapacity: e.target.value }))}
                    className="h-11"
                  />
                </div>
              </div>

              {/* Priority Customers */}
              <div className="space-y-2">
                <Label>Prioriteit klanten</Label>
                <div className="text-sm text-muted-foreground">
                  Klanten met hoge importance_score krijgen automatisch prioriteit
                </div>
                <div className="flex flex-wrap gap-2">
                  {constraints.priorityCustomers.map((customerId, index) => (
                    <Badge key={index} variant="secondary">
                      {customers.find(c => c.id === customerId)?.name || customerId}
                      <button
                        className="ml-2 hover:bg-destructive/20 rounded"
                        onClick={() => setConstraints(prev => ({
                          ...prev,
                          priorityCustomers: prev.priorityCustomers.filter((_, i) => i !== index)
                        }))}
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Weather Conditions */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">Weer Omstandigheden</CardTitle>
              <CardDescription className="text-sm">Weersinvloed op de route prestaties</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="temperature">Temperatuur (°C)</Label>
                  <Input
                    id="temperature"
                    type="number"
                    value={weatherData.temperature}
                    onChange={(e) => setWeatherData(prev => ({ ...prev, temperature: parseInt(e.target.value) || 0 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="precipitation">Neerslag (mm)</Label>
                  <Input
                    id="precipitation"
                    type="number"
                    step="0.1"
                    value={weatherData.precipitation}
                    onChange={(e) => setWeatherData(prev => ({ ...prev, precipitation: parseFloat(e.target.value) || 0 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wind-speed">Windsnelheid (km/h)</Label>
                  <Input
                    id="wind-speed"
                    type="number"
                    value={weatherData.windSpeed}
                    onChange={(e) => setWeatherData(prev => ({ ...prev, windSpeed: parseInt(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Optimize Button */}
          <Button 
            onClick={handleOptimize}
            disabled={!selectedRouteId || isOptimizing}
            className="w-full touch-target h-12 sm:h-11"
            size="lg"
          >
            {isOptimizing ? (
              <>
                <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
                <span className="text-sm sm:text-base">AI optimaliseert route...</span>
              </>
            ) : (
              <>
                <Brain className="h-5 w-5 mr-2" />
                <span className="text-sm sm:text-base">Route Optimaliseren</span>
              </>
            )}
          </Button>
        </TabsContent>

        <TabsContent value="results" className="space-y-4 sm:space-y-6">
          {lastOptimization ? (
            <>
              {/* Optimization Results */}
              <Card>
                <CardHeader className="p-4 sm:p-6">
                  <CardTitle className="text-lg sm:text-xl">Optimalisatie Resultaten</CardTitle>
                  <CardDescription className="text-sm">
                    Algoritme: {lastOptimization.algorithm} • 
                    Betrouwbaarheid: {Math.round(lastOptimization.confidence * 100)}%
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 p-4 sm:p-6">
                  {/* Savings Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="text-center p-3 bg-success/10 rounded-lg">
                      <Clock className="h-6 w-6 mx-auto mb-2 text-success" />
                      <p className="text-sm text-muted-foreground">Tijd bespaard</p>
                      <p className="text-lg font-bold text-success">
                        {lastOptimization.estimatedSavings.timeSavedMinutes} min
                      </p>
                    </div>

                    <div className="text-center p-3 bg-primary/10 rounded-lg">
                      <MapPin className="h-6 w-6 mx-auto mb-2 text-primary" />
                      <p className="text-sm text-muted-foreground">Afstand bespaard</p>
                      <p className="text-lg font-bold text-primary">
                        {lastOptimization.estimatedSavings.distanceSavedKm} km
                      </p>
                    </div>

                    <div className="text-center p-3 bg-orange-500/10 rounded-lg">
                      <Fuel className="h-6 w-6 mx-auto mb-2 text-orange-500" />
                      <p className="text-sm text-muted-foreground">Brandstof bespaard</p>
                      <p className="text-lg font-bold text-orange-500">
                        {lastOptimization.estimatedSavings.fuelSavedLiters}L
                      </p>
                    </div>

                    <div className="text-center p-3 bg-green-500/10 rounded-lg">
                      <DollarSign className="h-6 w-6 mx-auto mb-2 text-green-500" />
                      <p className="text-sm text-muted-foreground">Kosten bespaard</p>
                      <p className="text-lg font-bold text-green-500">
                        €{lastOptimization.estimatedSavings.costSavedEuros}
                      </p>
                    </div>
                  </div>

                  {/* Optimized Route Order */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Geoptimaliseerde Route Volgorde</h4>
                    <div className="space-y-2">
                      {lastOptimization.optimizedOrder.map((customer, index) => (
                        <div key={customer.id} className="flex items-center space-x-3 p-2 bg-muted/30 rounded">
                          <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-medium">{customer.name}</p>
                            <p className="text-xs text-muted-foreground">{customer.address}</p>
                          </div>
                          <Badge variant="outline">
                            Score: {customer.importance_score}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Apply Button */}
                  <div className="flex space-x-2 pt-4">
                    <Button 
                      onClick={handleApplyOptimization}
                      className="flex-1"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Route Toepassen
                    </Button>
                    <Button 
                      onClick={handleOptimize}
                      variant="outline"
                      disabled={isOptimizing}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Opnieuw
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">Geen optimalisatie resultaten beschikbaar</p>
                <p className="text-sm text-muted-foreground">Start een optimalisatie om resultaten te zien</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Optimalisatie Geschiedenis</CardTitle>
              <CardDescription>Eerdere AI optimalisaties en hun resultaten</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <Settings className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Optimalisatie geschiedenis wordt geladen...</p>
                <p className="text-sm">Functionaliteit wordt binnenkort toegevoegd</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};