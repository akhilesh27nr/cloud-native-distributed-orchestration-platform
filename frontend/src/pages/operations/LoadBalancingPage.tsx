import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchLoadBalancingStatus } from '../../api/scalability';
import { Network, Server, ArrowRightLeft, Activity, CheckCircle2, AlertTriangle } from 'lucide-react';

export function LoadBalancingPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['load-balancing'],
    queryFn: fetchLoadBalancingStatus,
    refetchInterval: 15000,
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'BALANCED': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'SLIGHTLY_UNBALANCED': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      case 'UNBALANCED': return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
      default: return 'text-slate-400 border-slate-500/30 bg-slate-500/10';
    }
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Network className="text-pink-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Intelligent Load Balancing</h1>
            <p className="text-sm text-slate-400">Live workload distribution across the worker fleet</p>
          </div>
        </div>
        {data && (
          <div className={`px-4 py-2 rounded-xl border font-bold flex items-center gap-2 ${getStatusColor(data.balanceStatus)}`}>
            {data.balanceStatus === 'BALANCED' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            {data.balanceStatus.replace('_', ' ')}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Loading balance metrics...</div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Summary Stats */}
          <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800 border border-slate-700 p-5 rounded-xl shadow-lg flex items-center gap-4">
              <div className="p-3 bg-pink-500/20 text-pink-400 rounded-lg"><Activity size={24} /></div>
              <div>
                <div className="text-xs text-slate-400">Average Load</div>
                <div className="text-2xl font-bold text-slate-100">{data?.averageLoad ?? 0}%</div>
              </div>
            </div>
            <div className="bg-slate-800 border border-slate-700 p-5 rounded-xl shadow-lg flex items-center gap-4">
              <div className="p-3 bg-amber-500/20 text-amber-400 rounded-lg"><AlertTriangle size={24} /></div>
              <div>
                <div className="text-xs text-slate-400">Peak Load</div>
                <div className="text-2xl font-bold text-slate-100">{data?.maxLoad ?? 0}%</div>
              </div>
            </div>
            <div className="bg-slate-800 border border-slate-700 p-5 rounded-xl shadow-lg flex items-center gap-4">
              <div className="p-3 bg-cyan-500/20 text-cyan-400 rounded-lg"><Server size={24} /></div>
              <div>
                <div className="text-xs text-slate-400">Active Workers</div>
                <div className="text-2xl font-bold text-slate-100">{data?.workers?.length ?? 0}</div>
              </div>
            </div>
          </div>

          {/* Worker Load Distribution */}
          <div className="xl:col-span-2 bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 font-semibold flex items-center gap-2">
              <Server size={18} className="text-cyan-400" /> Worker Capacity & Load
            </div>
            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-4">
              {(data?.workers ?? []).length === 0 ? (
                <div className="text-center text-slate-500 py-8">No online workers found.</div>
              ) : (
                (data?.workers ?? []).map((w: any) => {
                  const load = w.load_percent ?? 0;
                  const color = load >= 90 ? 'bg-rose-500' : load >= 70 ? 'bg-amber-500' : 'bg-emerald-500';
                  return (
                    <div key={w.id} className="bg-slate-900/50 p-3 rounded-lg border border-slate-700">
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-200">{w.instance_name}</span>
                          <span className="text-xs text-slate-500">({w.host_name})</span>
                        </div>
                        <span className={`text-xs font-bold ${load >= 90 ? 'text-rose-400' : 'text-slate-300'}`}>
                          {w.active_execution_count} / {w.max_concurrency} tasks ({load}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${Math.min(100, load)}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Live Balancing Decisions */}
          <div className="xl:col-span-1 bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 font-semibold flex items-center gap-2">
              <ArrowRightLeft size={18} className="text-pink-400" /> Routing Decisions
            </div>
            <div className="p-4 space-y-3">
              {(data?.recentDecisions ?? []).length === 0 ? (
                <div className="text-sm text-slate-500">No active routing decisions.</div>
              ) : (
                (data?.recentDecisions ?? []).map((d: any, i: number) => (
                  <div key={i} className="bg-slate-900 border border-slate-700 p-3 rounded-lg">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-emerald-400 text-sm">{d.decision}</span>
                      <span className="text-xs text-slate-500">{d.currentLoad}% load</span>
                    </div>
                    <div className="text-sm text-slate-200">{d.workerName}</div>
                    <div className="text-xs text-slate-400 mt-1">{d.reason}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
