import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchExecutiveOverview } from '../../api/advanced';
import { LineChart, BarChart3, Activity, ShieldCheck, TrendingUp, Users, ShoppingCart } from 'lucide-react';

export function ExecutiveDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['executive-overview'],
    queryFn: fetchExecutiveOverview,
    refetchInterval: 30000,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <TrendingUp className="text-violet-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Executive Operations Overview</h1>
          <p className="text-sm text-slate-400">Unified C-level view of business KPIs, infrastructure health, and compliance scores.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-10">Aggregating executive metrics...</div>
      ) : (
        <div className="space-y-6">
          {/* Business KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Gross Volume (24h)</div>
                <div className="text-3xl font-black text-emerald-400">${data?.grossVolumeUSD?.toLocaleString() ?? 0}</div>
              </div>
              <LineChart size={48} className="text-emerald-500/20" />
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Total Orders (Today)</div>
                <div className="text-3xl font-black text-blue-400">{data?.ordersToday?.toLocaleString() ?? 0}</div>
              </div>
              <ShoppingCart size={48} className="text-blue-500/20" />
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Active Customers</div>
                <div className="text-3xl font-black text-fuchsia-400">{data?.activeCustomers?.toLocaleString() ?? 0}</div>
              </div>
              <Users size={48} className="text-fuchsia-500/20" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* System Health */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex flex-col gap-6">
              <h2 className="font-bold flex items-center gap-2 border-b border-slate-700 pb-3"><Activity size={18} className="text-sky-400" /> Platform Engineering Health</h2>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1"><span className="text-slate-400">Workflow Success Rate</span><span className="font-bold">{data?.workflowSuccessRate ?? 0}%</span></div>
                  <div className="h-2 bg-slate-900 rounded overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${data?.workflowSuccessRate ?? 0}%` }}></div></div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1"><span className="text-slate-400">Worker Node Availability</span><span className="font-bold">{data?.activeWorkers}/{data?.totalWorkers} Online</span></div>
                  <div className="h-2 bg-slate-900 rounded overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${(data?.activeWorkers / Math.max(1, data?.totalWorkers)) * 100}%` }}></div></div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1"><span className="text-slate-400">System Error Rate</span><span className="font-bold">{data?.systemErrorRate ?? 0}%</span></div>
                  <div className="h-2 bg-slate-900 rounded overflow-hidden"><div className={`h-full ${data?.systemErrorRate > 5 ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${Math.min(100, data?.systemErrorRate ?? 0)}%` }}></div></div>
                </div>
              </div>
            </div>

            {/* Fulfillment & Processing */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex flex-col gap-6">
              <h2 className="font-bold flex items-center gap-2 border-b border-slate-700 pb-3"><ShieldCheck size={18} className="text-teal-400" /> Orchestration Operations</h2>
              
              <div className="space-y-4 flex-1">
                <div className="flex justify-between py-2 border-b border-slate-700/50">
                  <span className="text-slate-400 text-sm">Orders Processing</span>
                  <span className="font-mono text-cyan-400">{data?.ordersProcessing ?? 0}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-700/50">
                  <span className="text-slate-400 text-sm">Packages Awaiting Approval</span>
                  <span className="font-mono text-amber-400">{data?.packagesAwaitingApproval ?? 0}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-700/50">
                  <span className="text-slate-400 text-sm">Deliveries In Transit</span>
                  <span className="font-mono text-purple-400">{data?.deliveriesInTransit ?? 0}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400 text-sm">Completed Deliveries</span>
                  <span className="font-mono text-emerald-400">{data?.completedDeliveries ?? 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
