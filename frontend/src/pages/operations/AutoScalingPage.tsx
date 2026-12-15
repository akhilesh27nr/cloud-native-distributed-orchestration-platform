import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchScalingStatus, fetchScalingHistory, fetchScalingPolicies, createScalingPolicy, updateScalingPolicy, deleteScalingPolicy, evaluateScaling } from '../../api/scalability';
import type { AutoScalingPolicy } from '../../api/scalability';
import { TrendingUp, TrendingDown, Zap, Plus, Edit2, Trash2, X, RefreshCw, Activity } from 'lucide-react';

const ACTION_COLORS: Record<string, string> = {
  SCALE_OUT: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  SCALE_IN: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  NO_ACTION: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  COOLDOWN: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

const REC_ICONS: Record<string, React.ReactNode> = {
  SCALE_OUT: <TrendingUp size={16} className="text-emerald-400" />,
  SCALE_IN: <TrendingDown size={16} className="text-amber-400" />,
  NO_ACTION: <Activity size={16} className="text-slate-400" />,
};

export function AutoScalingPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<AutoScalingPolicy | null>(null);
  const [form, setForm] = useState<AutoScalingPolicy>({
    name: '', minWorkers: 1, maxWorkers: 10,
    scaleOutQueueDepthThreshold: 100, scaleInQueueDepthThreshold: 10,
    scaleOutUtilizationThreshold: 80, scaleInUtilizationThreshold: 20,
    cooldownSeconds: 120, enabled: true,
  });

  const { data: statusData, isLoading: statusLoading } = useQuery({ queryKey: ['scaling-status'], queryFn: fetchScalingStatus, refetchInterval: 10000 });
  const { data: policies = [] } = useQuery({ queryKey: ['scaling-policies'], queryFn: fetchScalingPolicies });
  const { data: history } = useQuery({ queryKey: ['scaling-history'], queryFn: () => fetchScalingHistory(0, 20) });

  const createMutation = useMutation({ mutationFn: createScalingPolicy, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['scaling-policies'] }); setShowForm(false); } });
  const updateMutation = useMutation({ mutationFn: ({ id, p }: { id: string; p: AutoScalingPolicy }) => updateScalingPolicy(id, p), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['scaling-policies'] }); setEditingPolicy(null); } });
  const deleteMutation = useMutation({ mutationFn: deleteScalingPolicy, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scaling-policies'] }) });
  const evaluateMutation = useMutation({ mutationFn: evaluateScaling, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['scaling-history'] }); queryClient.invalidateQueries({ queryKey: ['scaling-status'] }); } });

  const recommendation = statusData?.scalingRecommendation ?? 'NO_ACTION';
  const historyItems = Array.isArray(history) ? history : (history?.content ?? []);

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Zap className="text-amber-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Worker Auto-Scaling</h1>
            <p className="text-sm text-slate-400">Real-time workload monitoring and scaling decisions</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => evaluateMutation.mutate()} disabled={evaluateMutation.isPending}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 px-3 py-2 rounded-lg text-sm font-semibold">
            <RefreshCw size={15} className={evaluateMutation.isPending ? 'animate-spin' : ''} /> Evaluate Now
          </button>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 px-3 py-2 rounded-lg text-sm font-semibold">
            <Plus size={15} /> New Policy
          </button>
        </div>
      </div>

      {/* Live Status */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {[
          { label: 'Online Workers', value: statusData?.onlineWorkers ?? 0, color: 'text-cyan-400' },
          { label: 'Running Tasks', value: statusData?.runningTasks ?? 0, color: 'text-emerald-400' },
          { label: 'Queued Tasks', value: statusData?.queuedTasks ?? 0, color: 'text-amber-400' },
          { label: 'Queue Depth', value: statusData?.queueDepth ?? 0, color: 'text-rose-400' },
          { label: 'Utilization %', value: `${statusData?.utilizationPercent ?? 0}%`, color: 'text-purple-400' },
          { label: 'Avg Wait (s)', value: statusData?.avgQueueWaitSeconds ?? 0, color: 'text-blue-400' },
          { label: 'Recommendation', value: recommendation, color: recommendation === 'SCALE_OUT' ? 'text-emerald-400' : recommendation === 'SCALE_IN' ? 'text-amber-400' : 'text-slate-300' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-slate-800 border border-slate-700 p-3 rounded-xl text-center">
            <div className={`text-xl font-bold ${color} break-all`}>{value}</div>
            <div className="text-xs text-slate-400 mt-1">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1">
        {/* Policies */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 font-semibold flex items-center gap-2"><Zap size={16} className="text-amber-400" /> Scaling Policies</div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
            {(policies as AutoScalingPolicy[]).map((p: any) => (
              <div key={p.id} className={`border rounded-lg p-4 ${p.enabled ? 'border-amber-500/30 bg-amber-500/5' : 'border-slate-700 bg-slate-900'}`}>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-semibold">{p.name}</h3>
                    {p.description && <p className="text-xs text-slate-400">{p.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditingPolicy(p); }} className="p-1 text-blue-400 hover:bg-blue-400/20 rounded"><Edit2 size={14} /></button>
                    <button onClick={() => deleteMutation.mutate(p.id)} className="p-1 text-rose-400 hover:bg-rose-400/20 rounded"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>Workers: <span className="text-slate-200">{p.minWorkers} – {p.maxWorkers}</span></div>
                  <div>Cooldown: <span className="text-slate-200">{p.cooldownSeconds}s</span></div>
                  <div>Scale-out depth: <span className="text-slate-200">{p.scaleOutQueueDepthThreshold}</span></div>
                  <div>Scale-in depth: <span className="text-slate-200">{p.scaleInQueueDepthThreshold}</span></div>
                </div>
              </div>
            ))}
            {(policies as any[]).length === 0 && <div className="text-slate-500 text-sm text-center py-4">No policies configured.</div>}
          </div>
        </div>

        {/* Scaling History */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 font-semibold flex items-center gap-2"><Activity size={16} className="text-purple-400" /> Scaling Event History</div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {historyItems.length === 0 ? (
              <div className="text-slate-500 text-sm text-center py-8">No scaling events yet. Click "Evaluate Now" to record a decision.</div>
            ) : (
              <table className="w-full text-xs">
                <thead className="text-slate-400 bg-slate-900/50 sticky top-0"><tr>
                  <th className="px-4 py-2 text-left">Action</th>
                  <th className="px-4 py-2 text-left">Workers</th>
                  <th className="px-4 py-2 text-left">Queue</th>
                  <th className="px-4 py-2 text-left">Util%</th>
                  <th className="px-4 py-2 text-left">Time</th>
                </tr></thead>
                <tbody>
                  {historyItems.map((e: any) => (
                    <tr key={e.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded border text-xs font-bold ${ACTION_COLORS[e.action] ?? ACTION_COLORS.NO_ACTION}`}>{e.action}</span>
                      </td>
                      <td className="px-4 py-2 text-slate-300">{e.workersBefore} → {e.workersAfter}</td>
                      <td className="px-4 py-2 text-slate-300">{e.queueDepthAtEvent}</td>
                      <td className="px-4 py-2 text-slate-300">{e.utilizationPercentAtEvent?.toFixed(1)}%</td>
                      <td className="px-4 py-2 text-slate-400">{e.createdAt ? new Date(e.createdAt).toLocaleTimeString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Policy Form Modal */}
      {(showForm || editingPolicy) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">{editingPolicy ? 'Edit Policy' : 'New Scaling Policy'}</h2>
              <button onClick={() => { setShowForm(false); setEditingPolicy(null); }} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: 'Policy Name', key: 'name', type: 'text' },
                { label: 'Min Workers', key: 'minWorkers', type: 'number' },
                { label: 'Max Workers', key: 'maxWorkers', type: 'number' },
                { label: 'Scale-Out Queue Depth Threshold', key: 'scaleOutQueueDepthThreshold', type: 'number' },
                { label: 'Scale-In Queue Depth Threshold', key: 'scaleInQueueDepthThreshold', type: 'number' },
                { label: 'Cooldown Seconds', key: 'cooldownSeconds', type: 'number' },
              ].map(({ label, key, type }) => {
                const source = editingPolicy ?? form;
                return (
                  <div key={key}>
                    <label className="block text-sm text-slate-400 mb-1">{label}</label>
                    <input type={type} className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                      value={(source as any)[key] ?? ''}
                      onChange={e => {
                        const val = type === 'number' ? Number(e.target.value) : e.target.value;
                        if (editingPolicy) setEditingPolicy({ ...editingPolicy, [key]: val } as AutoScalingPolicy);
                        else setForm({ ...form, [key]: val });
                      }} />
                  </div>
                );
              })}
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => { setShowForm(false); setEditingPolicy(null); }} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button
                onClick={() => {
                  if (editingPolicy && editingPolicy.id) updateMutation.mutate({ id: editingPolicy.id, p: editingPolicy });
                  else createMutation.mutate(form);
                }}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 rounded font-semibold">
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Policy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
