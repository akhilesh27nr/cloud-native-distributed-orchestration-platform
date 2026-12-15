import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { compareExecutions } from '../../api/advanced';
import { GitCompare, Clock, CheckCircle, Search, AlertCircle } from 'lucide-react';

export function WorkflowComparisonPage() {
  const [id1, setId1] = useState('');
  const [id2, setId2] = useState('');
  const [fetchIds, setFetchIds] = useState<{id1: string, id2: string} | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['compare-executions', fetchIds],
    queryFn: () => compareExecutions(fetchIds!.id1, fetchIds!.id2),
    enabled: !!fetchIds,
  });

  const handleCompare = () => {
    if (id1 && id2) setFetchIds({ id1, id2 });
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <GitCompare className="text-indigo-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Execution Comparison Tool</h1>
          <p className="text-sm text-slate-400">Visually diff two workflow executions (DAG, durations, inputs, failures).</p>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg flex gap-4 items-end">
        <div className="flex-1">
          <label className="block text-xs text-slate-400 mb-1">Execution A (UUID)</label>
          <input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-sm" 
                 value={id1} onChange={e => setId1(e.target.value)} />
        </div>
        <div className="flex-1">
          <label className="block text-xs text-slate-400 mb-1">Execution B (UUID)</label>
          <input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-sm" 
                 value={id2} onChange={e => setId2(e.target.value)} />
        </div>
        <button onClick={handleCompare} className="bg-indigo-600 hover:bg-indigo-700 px-6 py-2 rounded font-semibold flex items-center gap-2 h-[38px]">
          <Search size={16} /> Compare
        </button>
      </div>

      {isLoading && <div className="text-center text-slate-500 py-10">Analyzing execution diffs...</div>}
      {error && <div className="text-center text-rose-400 py-10 bg-rose-500/10 border border-rose-500/20 rounded-xl">Executions not found or error occurred.</div>}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
          {[data.execution1, data.execution2].map((ex: any, idx: number) => (
            <div key={idx} className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col overflow-hidden">
              <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                <span className="font-mono font-bold text-sm text-indigo-300">Execution {idx === 0 ? 'A' : 'B'}</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${ex.status === 'SUCCEEDED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                  {ex.status}
                </span>
              </div>
              <div className="p-4 overflow-y-auto custom-scrollbar flex-1 space-y-4 text-sm">
                <div className="flex justify-between items-center bg-slate-900/50 p-3 rounded border border-slate-700">
                  <div className="flex items-center gap-2"><Clock size={16} className="text-slate-400"/> Duration</div>
                  <div className="font-mono font-bold text-indigo-400">{ex.durationMs ?? 0} ms</div>
                </div>
                
                <div>
                  <div className="text-slate-400 mb-1 text-xs uppercase tracking-wider font-semibold">Input Payload</div>
                  <pre className="bg-slate-900 p-3 rounded border border-slate-700 font-mono text-[11px] overflow-x-auto text-slate-300">
                    {ex.inputPayload || '{}'}
                  </pre>
                </div>

                {ex.failureMessage && (
                  <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded text-rose-300 flex items-start gap-2 text-xs">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span className="font-mono">{ex.failureMessage}</span>
                  </div>
                )}

                <div>
                  <div className="text-slate-400 mb-2 text-xs uppercase tracking-wider font-semibold">Task DAG ({ex.taskCount} nodes)</div>
                  <div className="space-y-2">
                    {ex.tasks.map((t: any, tidx: number) => (
                      <div key={tidx} className="flex justify-between items-center p-2 rounded bg-slate-900 border border-slate-700">
                        <div className="flex items-center gap-2">
                          <CheckCircle size={14} className={t.status === 'SUCCEEDED' ? 'text-emerald-500' : 'text-slate-500'} />
                          <span className="font-mono text-xs">{t.taskName}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          {t.retries > 0 && <span className="text-amber-400">{t.retries} retries</span>}
                          <span className="font-mono">{t.durationMs ?? 0}ms</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Diff Summary Strip across the bottom */}
          <div className="lg:col-span-2 bg-indigo-900/20 border border-indigo-500/30 p-4 rounded-xl flex items-center justify-between text-sm">
            <div className="flex gap-8">
              <div><span className="text-indigo-300 block text-xs">Duration Delta</span><span className="font-mono font-bold">{data.diff.durationDiffMs > 0 ? '+' : ''}{data.diff.durationDiffMs} ms</span></div>
              <div><span className="text-indigo-300 block text-xs">Task Count Delta</span><span className="font-mono font-bold">{data.diff.taskCountDiff > 0 ? '+' : ''}{data.diff.taskCountDiff} nodes</span></div>
              <div><span className="text-indigo-300 block text-xs">Inputs</span><span className="font-bold">{data.diff.inputChanged ? 'Modified' : 'Identical'}</span></div>
            </div>
            <div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${data.diff.statusChanged ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'}`}>
                {data.diff.statusChanged ? 'Status Diverged' : 'Status Matched'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
