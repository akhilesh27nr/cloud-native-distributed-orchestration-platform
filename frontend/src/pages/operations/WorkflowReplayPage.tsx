import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { replayWorkflow, fetchReplayHistory } from '../../api/advanced';
import { RotateCcw, Play, History, CheckCircle2, XCircle } from 'lucide-react';

export function WorkflowReplayPage() {
  const [executionId, setExecutionId] = useState('');
  const [overridePayload, setOverridePayload] = useState('');
  const [isSimulation, setIsSimulation] = useState(false);
  const queryClient = useQueryClient();

  const { data: history, isLoading } = useQuery({
    queryKey: ['replay-history', executionId],
    queryFn: () => fetchReplayHistory(executionId),
    enabled: !!executionId && executionId.length > 30,
  });

  const replayMutation = useMutation({
    mutationFn: () => replayWorkflow(executionId, { isSimulation, overridePayload: overridePayload || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['replay-history', executionId] });
      alert('Replay execution triggered successfully!');
    }
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <RotateCcw className="text-pink-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Workflow Replay Center</h1>
          <p className="text-sm text-slate-400">Trigger full or partial replays with optional state overrides and simulation mode.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col gap-4">
          <h2 className="font-semibold flex items-center gap-2 border-b border-slate-700 pb-2"><Play size={18} className="text-pink-400" /> New Replay</h2>
          
          <div>
            <label className="block text-sm text-slate-400 mb-1">Target Execution ID (UUID)</label>
            <input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-sm" 
                   value={executionId} onChange={e => setExecutionId(e.target.value)} placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000" />
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">Override Input Payload (Optional JSON)</label>
            <textarea className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-xs h-32" 
                      value={overridePayload} onChange={e => setOverridePayload(e.target.value)} placeholder="Leave blank to use original payload..." />
          </div>

          <label className="flex items-center gap-2 bg-slate-900 p-3 rounded border border-slate-700 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 rounded bg-slate-800 border-slate-600 text-pink-500" 
                   checked={isSimulation} onChange={e => setIsSimulation(e.target.checked)} />
            <div>
              <div className="font-semibold text-sm">Simulation Mode (Dry Run)</div>
              <div className="text-xs text-slate-400">Execute without external side effects (mocks payment, email, shipping).</div>
            </div>
          </label>

          <button onClick={() => replayMutation.mutate()} disabled={!executionId || replayMutation.isPending}
                  className="bg-pink-600 hover:bg-pink-700 disabled:opacity-50 px-4 py-2 rounded-lg font-semibold w-full mt-2 transition-colors">
            Trigger Replay Execution
          </button>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col">
          <h2 className="font-semibold flex items-center gap-2 border-b border-slate-700 pb-2 mb-4"><History size={18} className="text-slate-400" /> Replay History</h2>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3">
            {!executionId ? (
              <div className="text-center text-slate-500 text-sm mt-10">Enter an Execution ID to view history.</div>
            ) : isLoading ? (
              <div className="text-center text-slate-500 text-sm mt-10">Loading history...</div>
            ) : history?.length === 0 ? (
              <div className="text-center text-slate-500 text-sm mt-10">No replays found for this execution.</div>
            ) : (
              history?.map((r: any) => (
                <div key={r.id} className="bg-slate-900 border border-slate-700 p-3 rounded-lg flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs text-slate-300">{r.id}</span>
                    <span className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {r.status === 'SUCCEEDED' ? <CheckCircle2 size={16} className="text-emerald-400" /> : <XCircle size={16} className="text-amber-400" />}
                    <span className="text-sm font-bold">{r.status}</span>
                    {r.isSimulation && <span className="text-[10px] bg-pink-500/20 text-pink-400 px-1.5 py-0.5 rounded border border-pink-500/30 uppercase font-bold tracking-wider">Simulation</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
