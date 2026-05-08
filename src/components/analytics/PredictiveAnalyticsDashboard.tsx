import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePredictiveAnalytics } from '@/hooks/usePredictiveAnalytics';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { Brain, TrendingUp, AlertTriangle, Clock, Route, Zap, Target, BarChart3 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

interface PredictiveAnalyticsDashboardProps {
  className?: string;
}

export const PredictiveAnalyticsDashboard: React.FC<PredictiveAnalyticsDashboardProps> = ({ className }) => {
  const { user } = useSimpleAuth();
  const {
    predictions,
    alerts,
    trendData,
    isLoading,
    generatePrediction,
    dismissAlert,
    refreshData
  } = usePredictiveAnalytics();

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [predictionPeriod, setPredictionPeriod] = useState<'week' | 'month' | 'quarter'>('week');

  useEffect(() => {
    if (user) {
      refreshData();
    }
  }, [user, refreshData]);

  const handleGeneratePrediction = async () => {
    if (selectedRouteId) {
      await generatePrediction({
        type: 'efficiency',
        routeId: selectedRouteId,
        period: predictionPeriod
      });
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case 'high': return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case 'medium': return <Clock className="h-4 w-4 text-primary" />;
      case 'low': return <TrendingUp className="h-4 w-4 text-muted-foreground" />;
      default: return <Brain className="h-4 w-4 text-primary" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-2 text-muted-foreground">AI analyseert gegevens...</span>
      </div>
    );
  }

  const criticalAlerts = alerts.filter(alert => alert.severity === 'critical' || alert.severity === 'high');
  const upcomingPredictions = predictions.filter(p => 
    new Date(p.target_date) >= new Date() && 
    new Date(p.target_date) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-br from-primary/20 to-primary/10 rounded-lg">
            <Brain className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Predictive Analytics</h1>
            <p className="text-muted-foreground">AI-gestuurde voorspellingen en inzichten</p>
          </div>
        </div>
        <Button onClick={refreshData} variant="outline" size="sm">
          <Zap className="h-4 w-4 mr-2" />
          Data vernieuwen
        </Button>
      </div>

      {/* Critical Alerts */}
      {criticalAlerts.length > 0 && (
        <Alert className="border-destructive bg-destructive/5">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>Kritieke waarschuwingen:</strong> {criticalAlerts.length} issue(s) vereisen onmiddellijke aandacht.
          </AlertDescription>
        </Alert>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <Target className="h-4 w-4 text-primary" />
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Voorspellingen deze week</p>
                <p className="text-2xl font-bold">{upcomingPredictions.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Actieve waarschuwingen</p>
                <p className="text-2xl font-bold">{alerts.filter(a => !a.is_read).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4 text-success" />
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Gem. nauwkeurigheid</p>
                <p className="text-2xl font-bold">
                  {predictions.length > 0 
                    ? Math.round(predictions.reduce((acc, p) => acc + (p.confidence_score || 0), 0) / predictions.length * 100)
                    : 0}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Totaal voorspellingen</p>
                <p className="text-2xl font-bold">{predictions.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overzicht</TabsTrigger>
          <TabsTrigger value="predictions">Voorspellingen</TabsTrigger>
          <TabsTrigger value="alerts">Waarschuwingen</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Trend Analysis Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Performance Trends</CardTitle>
              <CardDescription>Voorspelde vs werkelijke prestaties</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line 
                    type="monotone" 
                    dataKey="predicted" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    name="Voorspeld"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="actual" 
                    stroke="hsl(var(--success))" 
                    strokeWidth={2}
                    name="Werkelijk"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Recent Predictions */}
          <Card>
            <CardHeader>
              <CardTitle>Recente Voorspellingen</CardTitle>
              <CardDescription>Laatste AI-gegenereerde inzichten</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {predictions.slice(0, 5).map((prediction) => (
                  <div key={prediction.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-primary/10 rounded">
                        <Brain className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{prediction.prediction_type}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(prediction.target_date).toLocaleDateString('nl-NL')}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">
                      {Math.round((prediction.confidence_score || 0) * 100)}% zekerheid
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="predictions" className="space-y-6">
          {/* Generate New Prediction */}
          <Card>
            <CardHeader>
              <CardTitle>Nieuwe Voorspelling Genereren</CardTitle>
              <CardDescription>Laat AI een nieuwe voorspelling maken</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex space-x-4">
                <Select value={selectedRouteId} onValueChange={setSelectedRouteId}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Selecteer route" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="route-1">Route A - Centrum</SelectItem>
                    <SelectItem value="route-2">Route B - Noord</SelectItem>
                    <SelectItem value="route-3">Route C - Zuid</SelectItem>
                  </SelectContent>
                </Select>
                
                <Select value={predictionPeriod} onValueChange={setPredictionPeriod as any}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">1 Week</SelectItem>
                    <SelectItem value="month">1 Maand</SelectItem>
                    <SelectItem value="quarter">3 Maanden</SelectItem>
                  </SelectContent>
                </Select>
                
                <Button onClick={handleGeneratePrediction} disabled={!selectedRouteId}>
                  <Brain className="h-4 w-4 mr-2" />
                  Voorspel
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* All Predictions */}
          <Card>
            <CardHeader>
              <CardTitle>Alle Voorspellingen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {predictions.map((prediction) => (
                  <div key={prediction.id} className="border rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{prediction.prediction_type}</h3>
                      <Badge variant="outline">
                        {Math.round((prediction.confidence_score || 0) * 100)}% zekerheid
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Doeldatum: {new Date(prediction.target_date).toLocaleDateString('nl-NL')}
                    </p>
                    <div className="text-sm">
                      <pre className="bg-muted p-2 rounded text-xs overflow-x-auto">
                        {JSON.stringify(prediction.predicted_value, null, 2)}
                      </pre>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Voorspellende Waarschuwingen</CardTitle>
              <CardDescription>AI-gegenereerde waarschuwingen en aanbevelingen</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {alerts.map((alert) => (
                  <div key={alert.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        {getSeverityIcon(alert.severity)}
                        <div className="space-y-1">
                          <h3 className="font-medium">{alert.title}</h3>
                          <p className="text-sm text-muted-foreground">{alert.message}</p>
                          {alert.target_date && (
                            <p className="text-xs text-muted-foreground">
                              Doeldatum: {new Date(alert.target_date).toLocaleDateString('nl-NL')}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant={getSeverityColor(alert.severity) as any}>
                          {alert.severity}
                        </Badge>
                        {!alert.is_read && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => dismissAlert(alert.id)}
                          >
                            Afhandelen
                          </Button>
                        )}
                      </div>
                    </div>
                    {alert.action_required && (
                      <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          Deze waarschuwing vereist onmiddellijke actie.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                ))}
                
                {alerts.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Geen waarschuwingen op dit moment</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Trend Analyse</CardTitle>
              <CardDescription>Voorspellingen gebaseerd op historische patronen</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="efficiency" fill="hsl(var(--primary))" name="Efficiency %" />
                  <Bar dataKey="satisfaction" fill="hsl(var(--success))" name="Tevredenheid %" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};