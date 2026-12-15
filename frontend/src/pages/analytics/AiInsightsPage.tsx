import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAiInsights } from '../../api/analytics';
import { useAppStore } from '../../hooks/useAppStore';
import { Sparkles, AlertTriangle, Info, ShieldAlert } from 'lucide-react';

export function AiInsightsPage() {
  const { namespaceId } = useAppStore();
  
  const { data: insights, isLoading } = useQuery({
    queryKey: ['ai-insights', namespaceId],
    queryFn: () => fetchAiInsights(namespaceId),
    refetchInterval: 30000
  });

  if (isLoading) return <div className="p-8 text-center text-slate-400">Analyzing platform telemetry...</div>;

  return (
    <div className="flex flex-col gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Sparkles className="text-purple-400" size={28} />
        <h1 className="text-2xl font-bold">AI Operational Insights</h1>
      </div>
      
      <p className="text-slate-400 max-w-3xl">
        Insights are generated dynamically by analyzing live orchestration telemetry, queue depths, worker capacities, and historical execution averages.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insights?.map((insight: any, idx: number) => {
          let Icon = Info;
          let borderColor = 'border-slate-700';
          let textColor = 'text-slate-300';
          let bg = 'bg-slate-800';

          if (insight.severity === 'CRITICAL') {
            Icon = ShieldAlert;
            borderColor = 'border-rose-500/50';
            textColor = 'text-rose-400';
            bg = 'bg-rose-950/20';
          } else if (insight.severity === 'WARNING') {
            Icon = AlertTriangle;
            borderColor = 'border-amber-500/50';
            textColor = 'text-amber-400';
            bg = 'bg-amber-950/20';
          } else if (insight.severity === 'INFO') {
            Icon = Info;
            borderColor = 'border-cyan-500/50';
            textColor = 'text-cyan-400';
            bg = 'bg-cyan-950/20';
          }

          return (
            <div key={idx} className={`border ${borderColor} ${bg} rounded-xl p-5 flex flex-col gap-3 shadow-lg`}>
              <div className="flex items-center gap-2">
                <Icon className={textColor} size={20} />
                <h3 className={`font-bold ${textColor}`}>{insight.type.replace(/_/g, ' ')}</h3>
              </div>
              <p className="text-slate-300 leading-relaxed">{insight.message}</p>
              
              {insight.data && Array.isArray(insight.data) && insight.data.length > 0 && (
                <div className="mt-2 bg-slate-900 rounded p-3 text-xs font-mono text-slate-400 overflow-x-auto">
                  <pre>{JSON.stringify(insight.data, null, 2)}</pre>
                </div>
              )}
              {insight.data && !Array.isArray(insight.data) && Object.keys(insight.data).length > 0 && (
                <div className="mt-2 bg-slate-900 rounded p-3 text-xs font-mono text-slate-400 overflow-x-auto">
                  <pre>{JSON.stringify(insight.data, null, 2)}</pre>
                </div>
              )}
            </div>
          );
        })}
        {insights?.length === 0 && (
          <div className="col-span-2 p-8 border border-slate-700 rounded-xl text-center text-slate-500 bg-slate-800">
            No active insights detected.
          </div>
        )}
      </div>
    </div>
  );
}
