import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchAllQuotas, fetchQuotaSummary, updateQuota } from '../../api/scalability';
import { Shield, Settings, CheckCircle2, AlertTriangle, AlertOctagon, X } from 'lucide-react';

export function ResourceQuotasPage() {
  const queryClient = useQueryClient();
  const [editingQuota, setEditingQuota] = useState<any>(null);

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['quota-summary'],
    queryFn: fetchQuotaSummary,
    refetchInterval: 30000,
  });

  const { data: quotas = [], isLoading: loadingQuotas } = useQuery({
    queryKey: ['quotas'],
    queryFn: fetchAllQuotas,
    refetchInterval: 30000,
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, q }: { id: string, q: any }) => updateQuota(id, q),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotas'] });
      setEditingQuota(null);
    }
  });

  const getUsageColor = (pct: number) => {
    if (pct >= 100) return 'bg-rose-500';
    if (pct >= 80) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Shield className="text-indigo-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Resource Quotas & Limits</h1>
          <p className="text-sm text-slate-400">Manage tenant-level resource limits and view real-time usage</p>
        </div>
      </div>

      {/* Summary */}
      {!loadingSummary && summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl text-center shadow-lg">
            <div className="text-2xl font-bold text-slate-100">{summary.totalTenants}</div>
            <div className="text-xs text-slate-400 mt-1">Total Tenants</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl text-center shadow-lg">
            <div className="text-2xl font-bold text-indigo-400">{summary.tenantsWithExplicitQuotas}</div>
            <div className="text-xs text-slate-400 mt-1">Custom Quotas Set</div>
          </div>
          <div className="bg-slate-800 border border-rose-500/30 p-4 rounded-xl text-center shadow-lg">
            <div className="text-2xl font-bold text-rose-400">{summary.tenantsAtRunningLimit}</div>
            <div className="text-xs text-slate-400 mt-1">At Execution Limit</div>
          </div>
          <div className="bg-slate-800 border border-amber-500/30 p-4 rounded-xl text-center shadow-lg">
            <div className="text-2xl font-bold text-amber-400">{summary.tenantsAtQueueLimit}</div>
            <div className="text-xs text-slate-400 mt-1">At Queue Limit</div>
          </div>
        </div>
      )}

      {/* Quotas List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loadingQuotas ? (
          <div className="text-center text-slate-500 py-12">Loading quotas...</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {(quotas as any[]).map((q: any) => (
              <div key={q.tenantId} className={`bg-slate-800 border rounded-xl p-5 shadow-lg ${q.hardLimitReached ? 'border-rose-500/50' : q.softLimitReached ? 'border-amber-500/50' : 'border-slate-700'}`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-slate-100 font-mono text-sm">{q.tenantId}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      {q.hardLimitReached ? <AlertOctagon size={14} className="text-rose-400" /> : q.softLimitReached ? <AlertTriangle size={14} className="text-amber-400" /> : <CheckCircle2 size={14} className="text-emerald-400" />}
                      <span className="text-xs text-slate-400">
                        {q.hardLimitReached ? 'Hard Limit Reached' : q.softLimitReached ? 'Warning Threshold Reached' : 'Within Limits'}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => setEditingQuota({ ...q })} className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors">
                    <Settings size={16} className="text-slate-300" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Running Executions</span>
                      <span className="font-bold text-slate-200">{q.currentRunningTasks} / {q.maxRunningExecutions} ({q.runningUsagePercent}%)</span>
                    </div>
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div className={`h-full transition-all ${getUsageColor(q.runningUsagePercent)}`} style={{ width: `${Math.min(100, q.runningUsagePercent)}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Queued Executions</span>
                      <span className="font-bold text-slate-200">{q.currentQueuedTasks} / {q.maxQueuedExecutions} ({q.queuedUsagePercent}%)</span>
                    </div>
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div className={`h-full transition-all ${getUsageColor(q.queuedUsagePercent)}`} style={{ width: `${Math.min(100, q.queuedUsagePercent)}%` }} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-700 text-xs text-center">
                  <div><div className="font-bold text-slate-300">{q.requestsPerSecond}</div><div className="text-slate-500">API req/s</div></div>
                  <div><div className="font-bold text-slate-300">{q.submissionsPerMinute}</div><div className="text-slate-500">Sub/min</div></div>
                  <div><div className="font-bold text-slate-300">{(q.maxArtifactBytes / 1024 / 1024).toFixed(0)} MB</div><div className="text-slate-500">Artifacts</div></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingQuota && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">Edit Tenant Quota</h2>
              <button onClick={() => setEditingQuota(null)} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-xs font-mono text-slate-400 mb-4">{editingQuota.tenantId}</div>
              {[
                { label: 'Max Running Executions', key: 'maxRunningExecutions' },
                { label: 'Max Queued Executions', key: 'maxQueuedExecutions' },
                { label: 'API Requests Per Second', key: 'requestsPerSecond' },
                { label: 'Workflow Submissions / Min', key: 'submissionsPerMinute' },
                { label: 'Max SSE Connections', key: 'maxSseConnections' },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-sm text-slate-400 mb-1">{label}</label>
                  <input type="number" className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={editingQuota[key]} onChange={e => setEditingQuota({ ...editingQuota, [key]: Number(e.target.value) })} />
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => setEditingQuota(null)} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => saveMutation.mutate({ id: editingQuota.tenantId, q: editingQuota })}
                disabled={saveMutation.isPending}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded font-semibold">
                {saveMutation.isPending ? 'Saving...' : 'Save Quota'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
