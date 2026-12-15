import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchWorkerAnalytics } from '../../api/analytics';
import { Cpu } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export function WorkerAnalyticsPage() {
  const { data: workers, isLoading } = useQuery({
    queryKey: ['worker-analytics'],
    queryFn: fetchWorkerAnalytics,
    refetchInterval: 15000
  });

  if (isLoading) return <div className="p-8 text-center text-slate-400">Loading worker analytics...</div>;

  const validWorkers = workers || [];

  return (
    <div className="flex flex-col gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Cpu className="text-blue-400" size={28} />
        <h1 className="text-2xl font-bold">Worker Analytics</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {validWorkers.map((w: any) => {
          const successRate = w.total_tasks > 0 ? (((w.total_tasks - w.failed_tasks) / w.total_tasks) * 100).toFixed(1) : '100.0';
          return (
            <div key={w.instance_name} className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-300 font-mono text-sm">{w.instance_name}</h3>
                <span className={`text-xs px-2 py-0.5 rounded font-bold ${w.status === 'ONLINE' ? 'bg-emerald-950/50 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                  {w.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div className="bg-slate-900 rounded p-2 text-center">
                  <div className="text-xs text-slate-500 mb-1">Total Tasks</div>
                  <div className="font-mono text-lg text-cyan-400">{w.total_tasks}</div>
                </div>
                <div className="bg-slate-900 rounded p-2 text-center">
                  <div className="text-xs text-slate-500 mb-1">Failed Tasks</div>
                  <div className="font-mono text-lg text-rose-400">{w.failed_tasks}</div>
                </div>
                <div className="bg-slate-900 rounded p-2 text-center">
                  <div className="text-xs text-slate-500 mb-1">Success Rate</div>
                  <div className="font-mono text-lg text-emerald-400">{successRate}%</div>
                </div>
                <div className="bg-slate-900 rounded p-2 text-center">
                  <div className="text-xs text-slate-500 mb-1">Avg Time</div>
                  <div className="font-mono text-lg text-amber-400">{(w.avg_duration || 0).toFixed(2)}s</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {validWorkers.length > 0 && (
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow mt-4 h-96">
          <h3 className="font-bold mb-6 text-slate-300">Worker Task Distribution</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={validWorkers}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="instance_name" stroke="#94a3b8" fontSize={11} tickFormatter={(val) => val.substring(0, 10) + '...'} />
              <YAxis stroke="#94a3b8" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#f1f5f9' }}
              />
              <Legend />
              <Bar dataKey="total_tasks" name="Total Tasks Processed" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="failed_tasks" name="Failed Tasks" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
