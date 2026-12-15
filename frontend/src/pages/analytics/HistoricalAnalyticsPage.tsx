import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchHistoricalAnalytics } from '../../api/analytics';
import { useAppStore } from '../../hooks/useAppStore';
import { History, Download, Filter } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function HistoricalAnalyticsPage() {
  const { namespaceId } = useAppStore();
  const [granularity, setGranularity] = useState('daily');

  const { data, isLoading } = useQuery({
    queryKey: ['historical-analytics', namespaceId, granularity],
    queryFn: () => fetchHistoricalAnalytics(namespaceId, granularity),
    refetchInterval: 60000
  });

  const exportCsv = () => {
    if (!data || data.length === 0) return;
    
    const headers = ['Time', 'Workflows Executed', 'Success Count'];
    const csvRows = [headers.join(',')];
    
    data.forEach((row: any) => {
      const time = new Date(row.time_bucket).toLocaleString();
      csvRows.push(`${time},${row.workflow_count},${row.success_count}`);
    });
    
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `historical_analytics_${granularity}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatChartData = (data || []).map((item: any) => ({
    time: granularity === 'hourly' 
      ? new Date(item.time_bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : new Date(item.time_bucket).toLocaleDateString(),
    total: item.workflow_count,
    success: item.success_count
  }));

  return (
    <div className="flex flex-col gap-6 text-slate-200 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <History className="text-amber-400" size={28} />
          <h1 className="text-2xl font-bold">Historical Reporting</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg p-1">
            <Filter size={16} className="text-slate-400 ml-2" />
            <select 
              value={granularity} 
              onChange={e => setGranularity(e.target.value)}
              className="bg-transparent text-slate-300 border-none outline-none text-sm p-1 pr-6"
            >
              <option value="hourly">Hourly (Last 24h)</option>
              <option value="daily">Daily (Last 30d)</option>
            </select>
          </div>
          <button 
            onClick={exportCsv}
            disabled={!data || data.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow h-[500px] flex flex-col">
        <h3 className="font-bold mb-6 text-slate-300">Execution Volume Trend</h3>
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center text-slate-400">Loading historical data...</div>
        ) : data?.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">No historical data available.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formatChartData}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
              />
              <Area type="monotone" dataKey="total" name="Total Executions" stroke="#38bdf8" fillOpacity={1} fill="url(#colorTotal)" />
              <Area type="monotone" dataKey="success" name="Successful Executions" stroke="#10b981" fillOpacity={1} fill="url(#colorSuccess)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow flex-1 overflow-hidden flex flex-col">
        <h3 className="font-bold mb-4 text-slate-300">Data Table</h3>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <table className="w-full text-left text-sm text-slate-400">
            <thead className="text-xs text-slate-300 uppercase bg-slate-900 sticky top-0">
              <tr>
                <th className="px-4 py-3">Time Period</th>
                <th className="px-4 py-3">Total Executions</th>
                <th className="px-4 py-3">Successful</th>
                <th className="px-4 py-3">Failed</th>
              </tr>
            </thead>
            <tbody>
              {(data || []).map((row: any, i: number) => (
                <tr key={i} className="border-b border-slate-700 hover:bg-slate-700/30">
                  <td className="px-4 py-3 font-mono">
                    {granularity === 'hourly' 
                      ? new Date(row.time_bucket).toLocaleString()
                      : new Date(row.time_bucket).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 font-mono">{row.workflow_count}</td>
                  <td className="px-4 py-3 font-mono text-emerald-400">{row.success_count}</td>
                  <td className="px-4 py-3 font-mono text-rose-400">{row.workflow_count - row.success_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
