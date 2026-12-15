import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchQueueAnalytics } from '../../api/analytics';
import { ListTree, Activity, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export function QueueAnalyticsPage() {
  const { data: queues, isLoading } = useQuery({
    queryKey: ['queue-analytics'],
    queryFn: fetchQueueAnalytics,
    refetchInterval: 15000 // Refresh every 15s
  });

  if (isLoading) return <div className="p-8 text-center text-slate-400">Loading RabbitMQ metrics...</div>;

  const validQueues = queues?.filter(q => q.name && !q.name.startsWith('amq.')) || [];

  return (
    <div className="flex flex-col gap-6 text-slate-200 h-full">
      <div className="flex items-center gap-3">
        <ListTree className="text-pink-400" size={28} />
        <h1 className="text-2xl font-bold">Queue Analytics</h1>
      </div>

      {!validQueues.length ? (
        <div className="p-8 border border-slate-700 rounded-xl text-center text-slate-500 bg-slate-800 flex items-center justify-center gap-2">
          <AlertTriangle size={20} /> 
          RabbitMQ Management API unreachable or no active queues.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {validQueues.map((q: any) => (
              <div key={q.name} className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow flex flex-col gap-2">
                <h3 className="font-bold text-slate-300 font-mono text-sm break-all">{q.name}</h3>
                
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div className="bg-slate-900 rounded p-2 text-center">
                    <div className="text-xs text-slate-500 mb-1">Messages</div>
                    <div className="font-mono text-lg text-cyan-400">{q.messages || 0}</div>
                  </div>
                  <div className="bg-slate-900 rounded p-2 text-center">
                    <div className="text-xs text-slate-500 mb-1">Unacked</div>
                    <div className="font-mono text-lg text-amber-400">{q.messages_unacknowledged || 0}</div>
                  </div>
                  <div className="bg-slate-900 rounded p-2 text-center">
                    <div className="text-xs text-slate-500 mb-1">Consumers</div>
                    <div className="font-mono text-lg text-slate-300">{q.consumers || 0}</div>
                  </div>
                  <div className="bg-slate-900 rounded p-2 text-center">
                    <div className="text-xs text-slate-500 mb-1">Msg/sec</div>
                    <div className="font-mono text-lg text-emerald-400">{q.messages_details?.rate?.toFixed(1) || '0.0'}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 h-96 mt-4">
            <h3 className="font-bold mb-4">Queue Depth Comparison</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={validQueues}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickFormatter={(val) => val.length > 15 ? val.substring(0, 15) + '...' : val} />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#f1f5f9' }} />
                <Legend />
                <Bar dataKey="messages_ready" name="Ready" stackId="a" fill="#38bdf8" />
                <Bar dataKey="messages_unacknowledged" name="Unacked" stackId="a" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
