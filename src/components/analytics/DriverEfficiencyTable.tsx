import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { User, Award, Clock, Target, TrendingUp, TrendingDown, Download } from 'lucide-react';

interface DriverEfficiencyTableProps {
  driverEfficiency: any[];
}

export const DriverEfficiencyTable: React.FC<DriverEfficiencyTableProps> = ({ driverEfficiency }) => {
  const formatPercentage = (value: number) => `${Math.round(value)}%`;
  const formatTime = (minutes: number) => `${Math.round(minutes)} min`;

  const getPerformanceBadge = (rate: number) => {
    if (rate >= 95) return { variant: 'default' as const, label: 'Uitstekend', icon: <Award className="h-3 w-3" /> };
    if (rate >= 85) return { variant: 'secondary' as const, label: 'Goed', icon: <TrendingUp className="h-3 w-3" /> };
    if (rate >= 75) return { variant: 'outline' as const, label: 'Gemiddeld', icon: <Target className="h-3 w-3" /> };
    return { variant: 'destructive' as const, label: 'Verbetering', icon: <TrendingDown className="h-3 w-3" /> };
  };

  const exportDriverData = () => {
    const csv = [
      'Chauffeur,Routes,Voltooiingspercentage,Op Tijd,Gem. Duur,Brandstof Eff.',
      ...driverEfficiency.map(driver => 
        `${driver.driverName},${driver.totalRoutes},${driver.averageCompletionRate}%,${driver.averageOnTimePercentage}%,${driver.averageTaskDuration} min,${driver.averageFuelEfficiency} km/L`
      )
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chauffeur-efficiency-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Chauffeur Efficiëntie
          </CardTitle>
          <Button variant="outline" size="sm" onClick={exportDriverData}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mobile-table-container">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chauffeur</TableHead>
                <TableHead className="text-center">Routes</TableHead>
                <TableHead className="text-center">Voltooiing</TableHead>
                <TableHead className="text-center">Op Tijd</TableHead>
                <TableHead className="text-center">Gem. Duur</TableHead>
                <TableHead className="text-center">Brandstof</TableHead>
                <TableHead className="text-center">Prestatie</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {driverEfficiency.map((driver, index) => {
                const performance = getPerformanceBadge(driver.averageCompletionRate);
                
                return (
                  <TableRow key={driver.driverId}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                          {driver.driverName.charAt(0).toUpperCase()}
                        </div>
                        <div className="mobile-text">
                          <div className="font-medium">{driver.driverName}</div>
                          <div className="text-sm text-muted-foreground">
                            Rang #{index + 1}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{driver.totalRoutes}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="h-2 w-16 bg-muted rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${driver.averageCompletionRate}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">
                          {formatPercentage(driver.averageCompletionRate)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {formatPercentage(driver.averageOnTimePercentage)}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        {formatTime(driver.averageTaskDuration)}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {driver.averageFuelEfficiency} km/L
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={performance.variant} className="flex items-center gap-1 w-fit mx-auto">
                        {performance.icon}
                        {performance.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        
        {driverEfficiency.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            Geen chauffeur data beschikbaar
          </div>
        )}
      </CardContent>
    </Card>
  );
};