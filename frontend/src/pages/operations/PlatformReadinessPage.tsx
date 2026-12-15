import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchReadinessState, evaluateReadiness } from '../../api/advanced';
import { ClipboardCheck, ShieldCheck, Zap, Server, Activity, AlertTriangle, Play } from 'lucide-react';

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Infrastructure: Server,
  Security: ShieldCheck,
  Monitoring: Activity,
  Backup: Zap,
  'Disaster Recovery': AlertTriangle,
};

export function PlatformReadinessPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['readiness'],
    queryFn: fetchReadinessState,
  });

  const evaluateMutation = useMutation({
    mutationFn: evaluateReadiness,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['readiness'] })
  });

  let items = [];
  try { items = JSON.parse(data?.itemsJson || '[]'); } catch {}

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="text-lime-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Production Readiness Checklist</h1>
            <p className="text-sm text-slate-400">Automated evaluation of platform configuration against launch requirements.</p>
          </div>
        </div>
        <button onClick={() => evaluateMutation.mutate()} disabled={evaluateMutation.isPending} 
                className="flex items-center gap-2 bg-lime-600 hover:bg-lime-700 px-4 py-2 rounded-lg font-semibold text-slate-900 transition-colors">
          <Play size={16} /> Re-evaluate Platform
        </button>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg p-8 flex items-center justify-between">
        <div>
          <h2 className="text-4xl font-black text-lime-400">{data?.overallScore ?? 0}/100</h2>
          <div className="text-sm font-semibold text-slate-400 mt-2 uppercase tracking-widest">Overall Readiness Score</div>
        </div>
        <div className="text-right text-xs text-slate-500">
          Last evaluated: {data?.evaluatedAt ? new Date(data.evaluatedAt).toLocaleString() : 'N/A'}<br />
          Evaluator: {data?.evaluatedBy || 'N/A'}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="col-span-full text-center text-slate-500 py-10">Evaluating platform configuration...</div>
        ) : (
          items.map((item: any, idx: number) => {
            const Icon = CATEGORY_ICONS[item.category] || Activity;
            return (
              <div key={idx} className={`p-4 rounded-xl border flex items-center justify-between ${item.status === 'PASS' ? 'bg-slate-900 border-lime-500/30' : item.status === 'FAIL' ? 'bg-rose-950/20 border-rose-500/30' : 'bg-amber-950/20 border-amber-500/30'}`}>
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-lg ${item.status === 'PASS' ? 'bg-lime-500/10 text-lime-400' : item.status === 'FAIL' ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'}`}>
                    <Icon size={20} />
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-semibold mb-0.5">{item.category}</div>
                    <div className="font-bold text-slate-200">{item.item}</div>
                  </div>
                </div>
                <div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${item.status === 'PASS' ? 'bg-lime-500/20 text-lime-400 border-lime-500/30' : item.status === 'FAIL' ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-amber-500/20 text-amber-400 border-amber-500/30'}`}>
                    {item.status}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
