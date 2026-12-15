import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchCostEstimate } from '../../api/scalability';
import { DollarSign, HardDrive, Cpu, Network, Database, MessageSquare } from 'lucide-react';

export function CostDashboardPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const { data, isLoading } = useQuery({
    queryKey: ['cost-estimate', period],
    queryFn: () => fetchCostEstimate(period),
    refetchInterval: 60000,
  });

  const costCards = [
    { label: 'Compute Cost', value: data?.computeCost, icon: Cpu, color: 'text-purple-400' },
    { label: 'Storage Cost', value: data?.storageCost, icon: HardDrive, color: 'text-amber-400' },
    { label: 'Network Cost', value: data?.networkCost, icon: Network, color: 'text-cyan-400' },
    { label: 'Queue Cost', value: data?.queueCost, icon: MessageSquare, color: 'text-pink-400' },
    { label: 'Database Cost', value: data?.databaseCost, icon: Database, color: 'text-blue-400' },
    { label: 'Task Processing', value: data?.taskProcessingCost, icon: DollarSign, color: 'text-emerald-400' },
  ];

  const formatCurrency = (val?: number) => {
    if (val === undefined) return '—';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <DollarSign className="text-emerald-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Platform Cost Dashboard</h1>
            <p className="text-sm text-slate-400">Estimated infrastructure costs based on actual usage</p>
          </div>
        </div>
        <div className="flex gap-2">
          {(['daily', 'weekly', 'monthly'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold capitalize transition-colors ${period === p ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Calculating cost estimates...</div>
      ) : (
        <>
          {/* Total Cost Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-900/20 border border-emerald-500/30 p-6 rounded-xl shadow-lg flex flex-col justify-center items-center">
              <div className="text-slate-300 font-semibold mb-2 capitalize">{period} Total Estimated Cost</div>
              <div className="text-5xl font-black text-emerald-400">{formatCurrency(data?.totalCost)}</div>
            </div>
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg flex flex-col justify-center items-center">
              <div className="text-slate-400 text-sm mb-1">Cost Per Workflow</div>
              <div className="text-3xl font-bold text-slate-100">{formatCurrency(data?.costPerWorkflow)}</div>
            </div>
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg flex flex-col justify-center items-center">
              <div className="text-slate-400 text-sm mb-1">Cost Per Task</div>
              <div className="text-3xl font-bold text-slate-100">{formatCurrency(data?.costPerTask)}</div>
            </div>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {costCards.map((c, i) => (
              <div key={i} className="bg-slate-800 border border-slate-700 p-4 rounded-xl flex items-center gap-4">
                <div className={`p-3 bg-slate-900 rounded-lg ${c.color}`}><c.icon size={20} /></div>
                <div>
                  <div className="text-sm text-slate-400">{c.label}</div>
                  <div className="text-xl font-bold text-slate-200">{formatCurrency(c.value)}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Usage Metrics Reference */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 mt-auto">
            <h3 className="font-semibold text-slate-200 mb-3 text-sm">Underlying Usage Metrics ({period})</h3>
            <div className="flex flex-wrap gap-6 text-sm">
              <div><span className="text-slate-400">Workers:</span> <span className="font-bold text-slate-200">{data?.onlineWorkers}</span></div>
              <div><span className="text-slate-400">Tasks:</span> <span className="font-bold text-slate-200">{(data?.totalTasksProcessed ?? 0).toLocaleString()}</span></div>
              <div><span className="text-slate-400">Storage:</span> <span className="font-bold text-slate-200">{data?.storageGb} GB</span></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
