import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useHistoricalAnalytics } from '../../api/hooks/useObservability';
import { safeFormatDate } from '../../utils/formatters';

export function WorkflowThroughputChart() {
  const { data: historicalData, isLoading, error } = useHistoricalAnalytics('daily');

  if (isLoading) {
    return (
      <div className="h-64 w-full bg-gray-50 dark:bg-gray-800/50 rounded-lg animate-pulse flex items-center justify-center">
        <span className="text-sm text-gray-500">Loading chart data...</span>
      </div>
    );
  }

  if (error || !historicalData || historicalData.length === 0) {
    return (
      <div className="h-64 w-full bg-gray-50 dark:bg-gray-800/50 rounded-lg flex items-center justify-center border border-dashed border-gray-200 dark:border-gray-700">
        <span className="text-sm text-gray-500 dark:text-gray-400">Historical throughput unavailable</span>
      </div>
    );
  }

  // Format data for Recharts
  const chartData = historicalData.map((d: any) => ({
    time: safeFormatDate(d.time_bucket, 'MMM dd'),
    total: parseInt(d.workflow_count, 10),
    success: parseInt(d.success_count, 10),
  }));

  return (
    <div className="h-72 w-full">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Workflow Execution Throughput (Last 30 Days)</h3>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <defs>
            <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" className="dark:stroke-gray-700" />
          <XAxis 
            dataKey="time" 
            tick={{ fontSize: 12, fill: '#6b7280' }} 
            tickLine={false} 
            axisLine={false} 
          />
          <YAxis 
            tick={{ fontSize: 12, fill: '#6b7280' }} 
            tickLine={false} 
            axisLine={false} 
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '0.375rem', color: '#f3f4f6', fontSize: '0.875rem' }}
            itemStyle={{ color: '#e5e7eb' }}
          />
          <Area type="monotone" dataKey="total" name="Total Workflows" stroke="#818cf8" fillOpacity={1} fill="url(#colorTotal)" />
          <Area type="monotone" dataKey="success" name="Successful" stroke="#34d399" fillOpacity={1} fill="url(#colorSuccess)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
