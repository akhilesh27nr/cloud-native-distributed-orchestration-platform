import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAlertRules, toggleAlertRule, createAlertRule } from '../../api/observability';
import { BellRing, Plus, Power, PowerOff, Activity, X } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function AlertRulesPage() {
  const { tenantId } = useAppStore();
  const queryClient = useQueryClient();
  const [showNewRule, setShowNewRule] = useState(false);
  const [name, setName] = useState('');
  const [metricType, setMetricType] = useState('FAILURE_RATE');
  const [threshold, setThreshold] = useState('5');
  const [windowSeconds, setWindowSeconds] = useState('300');
  const [cooldownMinutes, setCooldownMinutes] = useState('15');
  const [severity, setSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');
  const [formError, setFormError] = useState('');

  const { data: rules, isLoading } = useQuery({
    queryKey: ['alert-rules', tenantId],
    queryFn: () => getAlertRules(),
    enabled: !!tenantId
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string, enabled: boolean }) => toggleAlertRule(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules'] });
    }
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createAlertRule({
        name: name.trim(),
        metricType: metricType.trim(),
        threshold: Number(threshold),
        windowSeconds: Number(windowSeconds),
        cooldownMinutes: Number(cooldownMinutes),
        severity,
        enabled: true,
      } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules'] });
      setShowNewRule(false);
      setName('');
      setFormError('');
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || err?.message || 'Failed to create alert rule');
    },
  });

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Rule name is required.');
      return;
    }
    if (!Number.isFinite(Number(threshold)) || Number(threshold) <= 0) {
      setFormError('Threshold must be a positive number.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-2">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <BellRing className="text-amber-500" size={28} />
          <h1 className="text-2xl font-bold">Operational Alert Rules</h1>
        </div>
        <button 
          onClick={() => setShowNewRule(true)}
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-amber-500/20"
        >
          <Plus size={16} /> New Rule
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full text-center text-slate-400 py-10">Loading alert rules...</div>
        ) : rules?.length === 0 ? (
          <div className="col-span-full text-center text-slate-400 py-10 bg-slate-800 border border-slate-700 rounded-xl">No alert rules configured. Click "New Rule" to get started.</div>
        ) : (
          rules?.map((rule) => (
            <div key={rule.id} className={`bg-slate-800 border ${rule.enabled ? 'border-slate-600' : 'border-slate-700 opacity-70'} rounded-xl p-5 shadow-lg relative transition-all hover:shadow-xl`}>
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${rule.enabled ? 'bg-amber-500/20 text-amber-500' : 'bg-slate-700 text-slate-400'}`}>
                    <Activity size={20} />
                  </div>
                  <div>
                    <h3 className={`font-bold ${rule.enabled ? 'text-slate-200' : 'text-slate-400'}`}>{rule.name}</h3>
                    <div className="text-xs text-slate-500 font-mono">ID: {rule.id.substring(0, 8)}...</div>
                  </div>
                </div>
                
                <button 
                  onClick={() => toggleMutation.mutate({ id: rule.id, enabled: !rule.enabled })}
                  className={`p-1.5 rounded-full transition-colors ${rule.enabled ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
                  title={rule.enabled ? 'Disable rule' : 'Enable rule'}
                >
                  {rule.enabled ? <Power size={16} /> : <PowerOff size={16} />}
                </button>
              </div>

              <div className="space-y-3 mb-6">
                <div className="bg-slate-900 rounded p-3 border border-slate-700 font-mono text-sm">
                  <span className="text-blue-400">{rule.metricType}</span> <span className="text-slate-300">&gt;</span> <span className="text-emerald-400">{rule.threshold}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block mb-0.5">Evaluation Window</span>
                    <span className="font-semibold text-slate-300">{rule.windowSeconds}s</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">Cooldown Period</span>
                    <span className="font-semibold text-slate-300">{rule.cooldownMinutes}m</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">Severity</span>
                    <span className={`font-bold ${
                      rule.severity === 'CRITICAL' ? 'text-red-400' : 
                      rule.severity === 'HIGH' ? 'text-orange-400' : 
                      rule.severity === 'MEDIUM' ? 'text-amber-400' : 'text-blue-400'
                    }`}>{rule.severity}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center border-t border-slate-700 pt-4 mt-auto">
                <span className={`text-xs font-semibold ${rule.enabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {rule.enabled ? 'Active Monitoring' : 'Paused'}
                </span>
                <button
                  onClick={() => toggleMutation.mutate({ id: rule.id, enabled: !rule.enabled })}
                  className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                >
                  {rule.enabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {showNewRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-100">Create Alert Rule</h2>
              <button onClick={() => setShowNewRule(false)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="mb-3 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreateRule} className="space-y-4 text-sm">
              <div>
                <label className="block text-slate-400 mb-1">Rule Name *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., High Task Failure Rate"
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Metric Type</label>
                  <select
                    value={metricType}
                    onChange={(e) => setMetricType(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  >
                    <option value="FAILURE_RATE">FAILURE_RATE</option>
                    <option value="QUEUE_DEPTH">QUEUE_DEPTH</option>
                    <option value="LATENCY_P95">LATENCY_P95</option>
                    <option value="WORKER_SATURATION">WORKER_SATURATION</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Threshold *</label>
                  <input
                    type="number"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Window (s)</label>
                  <input
                    type="number"
                    value={windowSeconds}
                    onChange={(e) => setWindowSeconds(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Cooldown (m)</label>
                  <input
                    type="number"
                    value={cooldownMinutes}
                    onChange={(e) => setCooldownMinutes(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRule(false)}
                  className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white font-medium"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
