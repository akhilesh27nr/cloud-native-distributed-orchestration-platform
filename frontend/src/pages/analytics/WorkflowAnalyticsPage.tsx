import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchWorkflowAnalytics } from '../../api/analytics';
import { useAppStore } from '../../hooks/useAppStore';
import { Share2, Activity } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function WorkflowAnalyticsPage() {
  const { namespaceId } = useAppStore();
  
  const { data, isLoading } = useQuery({
    queryKey: ['workflow-analytics', namespaceId],
    queryFn: () => fetchWorkflowAnalytics(namespaceId),
    refetchInterval: 30000
  });

  if (isLoading) return <div className="p-8 text-center text-slate-400">Loading workflow analytics...</div>;

  const stats = data?.stats || { total: 0, succeeded: 0, failed: 0, avg_duration: 0 };
  const throughput = data?.throughput || [];

  const formatChartData = throughput.map((item: any) => ({
    time: new Date(item.time_bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    count: item.count
  }));

  const successRate = stats.total > 0 ? ((stats.succeeded / stats.total) * 100).toFixed(1) : '0.0';

  return (
    <div className="flex flex-col gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Share2 className="text-purple-400" size={28} />
        <h1 className="text-2xl font-bold">Workflow Analytics</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow">
          <div className="text-slate-400 text-sm mb-1">Total Executions (24h)</div>
          <div className="text-3xl font-bold font-mono text-slate-200">{stats.total}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow">
          <div className="text-slate-400 text-sm mb-1">Success Rate</div>
          <div className="text-3xl font-bold font-mono text-emerald-400">{successRate}%</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow">
          <div className="text-slate-400 text-sm mb-1">Failed Executions</div>
          <div className="text-3xl font-bold font-mono text-rose-400">{stats.failed}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow">
          <div className="text-slate-400 text-sm mb-1">Avg Duration</div>
          <div className="text-3xl font-bold font-mono text-cyan-400">{(stats.avg_duration || 0).toFixed(2)}s</div>
        </div>
      </div>

      <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow flex flex-col gap-4">
        <h3 className="font-bold flex items-center gap-2">
          <Activity size={18} className="text-cyan-400" /> Hourly Throughput Trend
        </h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={formatChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
                itemStyle={{ color: '#38bdf8' }}
              />
              <Line type="monotone" dataKey="count" name="Executions" stroke="#38bdf8" strokeWidth={3} dot={{ r: 4, fill: '#0ea5e9' }} activeDot={{ r: 8 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
