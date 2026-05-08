// Utility functions voor route performance berekeningen

export interface RoutePerformanceData {
  routeId: string;
  routeName: string;
  date: string;
  totalTasks: number;
  completedTasks: number;
  totalDistance: number;
  totalDuration: number;
  plannedDuration: number;
  onTimePercentage: number;
  fuelEfficiency: number;
  customerSatisfaction: number;
  driverId?: string;
  driverName?: string;
}

export interface DriverEfficiencyData {
  driverId: string;
  driverName: string;
  totalRoutes: number;
  averageCompletionRate: number;
  averageOnTimePercentage: number;
  averageFuelEfficiency: number;
  averageCustomerSatisfaction: number;
  totalDistanceDriven: number;
  rank: number;
}

export interface RouteKPIs {
  totalRoutes: number;
  averageCompletionRate: number;
  averageOnTimePercentage: number;
  averageFuelEfficiency: number;
  averageCustomerSatisfaction: number;
  totalDistanceOptimized: number;
  fuelSaved: number;
  timeSaved: number;
  costSaved: number;
}

export class RouteMetricsCalculator {
  
  static calculateCompletionRate(completed: number, total: number): number {
    if (total === 0) return 0;
    return Math.round((completed / total) * 100);
  }

  static calculateOnTimePercentage(
    actualDuration: number, 
    plannedDuration: number
  ): number {
    if (plannedDuration === 0) return 100;
    const variance = Math.abs(actualDuration - plannedDuration) / plannedDuration;
    // Considereer on-time als binnen 10% van geplande tijd
    return variance <= 0.1 ? 100 : Math.max(0, 100 - (variance * 100));
  }

  static calculateFuelEfficiency(
    distanceKm: number, 
    fuelLiters: number
  ): number {
    if (fuelLiters === 0) return 0;
    return Math.round((distanceKm / fuelLiters) * 100) / 100; // km per liter
  }

  static calculateEfficiencyScore(
    completionRate: number,
    onTimePercentage: number,
    fuelEfficiency: number,
    customerSatisfaction: number
  ): number {
    // Gewogen gemiddelde van alle factoren
    const weights = {
      completion: 0.3,
      onTime: 0.25,
      fuel: 0.2,
      satisfaction: 0.25
    };

    const normalizedFuel = Math.min(100, (fuelEfficiency / 15) * 100); // Normaliseer naar max 15 km/l
    const normalizedSatisfaction = (customerSatisfaction / 5) * 100; // 5-punt schaal naar percentage

    return Math.round(
      (completionRate * weights.completion) +
      (onTimePercentage * weights.onTime) +
      (normalizedFuel * weights.fuel) +
      (normalizedSatisfaction * weights.satisfaction)
    );
  }

  static calculateRouteKPIs(
    performanceData: RoutePerformanceData[],
    options?: {
      fuelPricePerLiter?: number;
      timeCostPerMinute?: number;
      fuelSavingPercentage?: number;
    }
  ): RouteKPIs {
    const fuelPrice = options?.fuelPricePerLiter ?? 1.65;
    const timeCost = options?.timeCostPerMinute ?? 0.50;
    const savingPct = (options?.fuelSavingPercentage ?? 5) / 100;
    if (performanceData.length === 0) {
      return {
        totalRoutes: 0,
        averageCompletionRate: 0,
        averageOnTimePercentage: 0,
        averageFuelEfficiency: 0,
        averageCustomerSatisfaction: 0,
        totalDistanceOptimized: 0,
        fuelSaved: 0,
        timeSaved: 0,
        costSaved: 0
      };
    }

    const totalRoutes = performanceData.length;
    const totalDistance = performanceData.reduce((sum, route) => sum + route.totalDistance, 0);
    
    const averageCompletionRate = Math.round(
      performanceData.reduce((sum, route) => 
        sum + this.calculateCompletionRate(route.completedTasks, route.totalTasks), 0
      ) / totalRoutes
    );

    const averageOnTimePercentage = Math.round(
      performanceData.reduce((sum, route) => sum + route.onTimePercentage, 0) / totalRoutes
    );

    const averageFuelEfficiency = Math.round(
      (performanceData.reduce((sum, route) => sum + route.fuelEfficiency, 0) / totalRoutes) * 100
    ) / 100;

    const averageCustomerSatisfaction = Math.round(
      (performanceData.reduce((sum, route) => sum + route.customerSatisfaction, 0) / totalRoutes) * 100
    ) / 100;

    // Geschatte besparingen (basis berekeningen)
    const timeSaved = performanceData.reduce((sum, route) => {
      const saved = Math.max(0, route.plannedDuration - route.totalDuration);
      return sum + saved;
    }, 0);

    const fuelSaved = totalDistance * savingPct;
    const costSaved = (fuelSaved * fuelPrice) + (timeSaved * timeCost);

    return {
      totalRoutes,
      averageCompletionRate,
      averageOnTimePercentage,
      averageFuelEfficiency,
      averageCustomerSatisfaction,
      totalDistanceOptimized: Math.round(totalDistance),
      fuelSaved: Math.round(fuelSaved * 100) / 100,
      timeSaved: Math.round(timeSaved),
      costSaved: Math.round(costSaved * 100) / 100
    };
  }

  static calculateDriverEfficiency(
    performanceData: RoutePerformanceData[]
  ): DriverEfficiencyData[] {
    const driverMap = new Map<string, RoutePerformanceData[]>();
    
    // Groepeer data per chauffeur
    performanceData.forEach(route => {
      if (route.driverId) {
        if (!driverMap.has(route.driverId)) {
          driverMap.set(route.driverId, []);
        }
        driverMap.get(route.driverId)!.push(route);
      }
    });

    const driverEfficiency: DriverEfficiencyData[] = [];

    driverMap.forEach((routes, driverId) => {
      const totalRoutes = routes.length;
      const driverName = routes[0].driverName || 'Onbekend';
      
      const averageCompletionRate = Math.round(
        routes.reduce((sum, route) => 
          sum + this.calculateCompletionRate(route.completedTasks, route.totalTasks), 0
        ) / totalRoutes
      );

      const averageOnTimePercentage = Math.round(
        routes.reduce((sum, route) => sum + route.onTimePercentage, 0) / totalRoutes
      );

      const averageFuelEfficiency = Math.round(
        (routes.reduce((sum, route) => sum + route.fuelEfficiency, 0) / totalRoutes) * 100
      ) / 100;

      const averageCustomerSatisfaction = Math.round(
        (routes.reduce((sum, route) => sum + route.customerSatisfaction, 0) / totalRoutes) * 100
      ) / 100;

      const totalDistanceDriven = Math.round(
        routes.reduce((sum, route) => sum + route.totalDistance, 0)
      );

      driverEfficiency.push({
        driverId,
        driverName,
        totalRoutes,
        averageCompletionRate,
        averageOnTimePercentage,
        averageFuelEfficiency,
        averageCustomerSatisfaction,
        totalDistanceDriven,
        rank: 0 // Wordt later berekend
      });
    });

    // Bereken ranking gebaseerd op overall efficiency score
    driverEfficiency.forEach(driver => {
      driver.rank = this.calculateEfficiencyScore(
        driver.averageCompletionRate,
        driver.averageOnTimePercentage,
        driver.averageFuelEfficiency,
        driver.averageCustomerSatisfaction
      );
    });

    // Sorteer op rank (hoogste eerst)
    driverEfficiency.sort((a, b) => b.rank - a.rank);

    // Update rank posities
    driverEfficiency.forEach((driver, index) => {
      driver.rank = index + 1;
    });

    return driverEfficiency;
  }

  static calculateTrendData(
    performanceData: RoutePerformanceData[],
    days: number = 30
  ) {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);

    const filteredData = performanceData.filter(route => {
      const routeDate = new Date(route.date);
      return routeDate >= startDate && routeDate <= endDate;
    });

    // Groepeer per dag
    const dailyData = new Map<string, RoutePerformanceData[]>();
    filteredData.forEach(route => {
      const dateKey = route.date;
      if (!dailyData.has(dateKey)) {
        dailyData.set(dateKey, []);
      }
      dailyData.get(dateKey)!.push(route);
    });

    // Bereken dagelijkse gemiddelden
    const trendData = Array.from(dailyData.entries()).map(([date, routes]) => {
      const kpis = this.calculateRouteKPIs(routes);
      return {
        date,
        ...kpis
      };
    }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return trendData;
  }

  static generatePerformanceReport(
    performanceData: RoutePerformanceData[],
    period: 'daily' | 'weekly' | 'monthly' = 'weekly'
  ) {
    const kpis = this.calculateRouteKPIs(performanceData);
    const driverEfficiency = this.calculateDriverEfficiency(performanceData);
    const trendData = this.calculateTrendData(performanceData, 
      period === 'daily' ? 7 : period === 'weekly' ? 30 : 90
    );

    // Identificeer verbeterpunten
    const improvements = [];
    if (kpis.averageCompletionRate < 85) {
      improvements.push('Taak voltooiingspercentage kan worden verhoogd');
    }
    if (kpis.averageOnTimePercentage < 80) {
      improvements.push('Op-tijd percentage heeft aandacht nodig');
    }
    if (kpis.averageFuelEfficiency < 12) {
      improvements.push('Brandstofefficiëntie kan worden verbeterd');
    }
    if (kpis.averageCustomerSatisfaction < 4) {
      improvements.push('Klanttevredenheid heeft prioriteit');
    }

    return {
      kpis,
      driverEfficiency,
      trendData,
      improvements,
      generatedAt: new Date().toISOString(),
      period
    };
  }
}