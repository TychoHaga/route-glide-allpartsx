import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

interface PerformanceChartsProps {
  trendData: any[];
  kpis: any;
}

export const PerformanceCharts: React.FC<PerformanceChartsProps> = ({ trendData, kpis }) => {
  // Mock data for charts
  const completionTrendData = [
    { date: '2024-01', completion: 85, onTime: 78 },
    { date: '2024-02', completion: 88, onTime: 82 },
    { date: '2024-03', completion: 92, onTime: 85 },
    { date: '2024-04', completion: 89, onTime: 88 },
    { date: '2024-05', completion: 94, onTime: 91 },
    { date: '2024-06', completion: 91, onTime: 87 },
  ];

  const fuelEfficiencyData = [
    { month: 'Jan', efficiency: 8.2, cost: 1250 },
    { month: 'Feb', efficiency: 8.5, cost: 1180 },
    { month: 'Mar', efficiency: 8.8, cost: 1120 },
    { month: 'Apr', efficiency: 8.6, cost: 1160 },
    { month: 'Mei', efficiency: 9.1, cost: 1080 },
    { month: 'Jun', efficiency: 8.9, cost: 1100 },
  ];

  const taskDistributionData = [
    { name: 'Voltooid', value: kpis.averageCompletionRate, color: '#22c55e' },
    { name: 'In behandeling', value: 100 - kpis.averageCompletionRate, color: '#f59e0b' },
  ];

  return (
    <div className="space-y-6">
      {/* Completion Rate Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Voltooiings- en Op Tijd Trends</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={completionTrendData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey="completion" 
                stroke="#3b82f6" 
                strokeWidth={2}
                name="Voltooiingspercentage"
              />
              <Line 
                type="monotone" 
                dataKey="onTime" 
                stroke="#10b981" 
                strokeWidth={2}
                name="Op tijd percentage"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Fuel Efficiency */}
        <Card>
          <CardHeader>
            <CardTitle>Brandstof Efficiëntie</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={fuelEfficiencyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="efficiency" fill="#3b82f6" name="Efficiëntie (km/L)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Task Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Taak Verdeling</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={taskDistributionData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {taskDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};