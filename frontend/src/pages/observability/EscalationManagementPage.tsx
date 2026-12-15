import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createEscalationPolicy, getEscalationPolicies } from '../../api/observability';
import { Users, PhoneCall, Clock, Plus, Shield, User, X } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function EscalationManagementPage() {
  const { tenantId } = useAppStore();
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [level, setLevel] = useState('1');
  const [timeoutMinutes, setTimeoutMinutes] = useState('15');
  const [targetType, setTargetType] = useState<'TEAM' | 'USER' | 'CHANNEL'>('TEAM');
  const [targetValue, setTargetValue] = useState('');
  const [formError, setFormError] = useState('');

  const { data: policies, isLoading } = useQuery({
    queryKey: ['escalation-policies', tenantId],
    queryFn: () => getEscalationPolicies(),
    enabled: !!tenantId
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createEscalationPolicy({
        level: Number(level),
        timeoutMinutes: Number(timeoutMinutes),
        targetType,
        targetValue: targetValue.trim(),
      } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['escalation-policies'] });
      setShowAddModal(false);
      setTargetValue('');
      setFormError('');
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || err?.message || 'Failed to add escalation policy.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetValue.trim()) {
      setFormError('Escalation target is required.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-2">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <PhoneCall className="text-purple-500" size={28} />
          <h1 className="text-2xl font-bold">Escalation Policies</h1>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-purple-500/20"
          >
            <Plus size={16} /> Add Policy
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg">
            <h2 className="font-semibold text-lg flex items-center gap-2 mb-6 text-slate-300">
              <Shield size={18} /> Default Escalation Path
            </h2>
            
            <div className="space-y-0 relative">
              {isLoading ? (
                <div className="text-center py-10 text-slate-500">Loading escalation path...</div>
              ) : policies?.length === 0 ? (
                <div className="text-center py-10 text-slate-500">No escalation policies defined.</div>
              ) : (
                policies?.map((policy, idx) => (
                  <div key={policy.id} className="relative pl-12 pb-8 last:pb-0">
                    {/* Line connecting steps */}
                    {idx < policies.length - 1 && (
                      <div className="absolute left-6 top-8 bottom-0 w-0.5 bg-slate-700"></div>
                    )}
                    
                    {/* Circle */}
                    <div className="absolute left-[13px] top-2 w-6 h-6 rounded-full bg-slate-800 border-2 border-purple-500 flex items-center justify-center z-10 shadow-lg shadow-purple-500/20">
                      <span className="text-[10px] font-bold text-purple-400">{policy.level}</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 transition-all hover:border-slate-500">
                      <div className="flex justify-between items-center mb-3">
                        <h3 className="font-bold text-lg text-slate-200">Level {policy.level} Escalation</h3>
                        <span className="flex items-center gap-1 text-xs font-semibold bg-slate-800 px-2 py-1 rounded text-slate-400 border border-slate-700">
                          <Clock size={12} className="text-amber-500" />
                          Escalates after {policy.timeoutMinutes}m
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-3 bg-slate-800/50 p-3 rounded-lg border border-slate-700/50">
                        <div className="p-2 bg-purple-500/10 rounded-full text-purple-400">
                          {policy.targetType === 'TEAM' ? <Users size={16} /> : <User size={16} />}
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">{policy.targetType}</div>
                          <div className="font-semibold text-slate-300">{policy.targetValue}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg">
            <h2 className="font-semibold text-lg mb-4 text-slate-300">Escalation Summary</h2>
            <div className="space-y-4">
              <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                <div className="text-xs text-slate-500 mb-1">Configured Tiers</div>
                <div className="text-2xl font-bold text-purple-400">{policies?.length || 0}</div>
              </div>
              <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                <div className="text-xs text-slate-500 mb-1">Initial Response Timeout</div>
                <div className="text-2xl font-bold text-slate-200">
                  {policies && policies.length > 0 ? `${Math.min(...policies.map((p) => p.timeoutMinutes || 0))}m` : 'Not set'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-100">Add Escalation Policy</h2>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="mb-3 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Level</label>
                  <input
                    type="number"
                    min={1}
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Timeout (min)</label>
                  <input
                    type="number"
                    min={1}
                    value={timeoutMinutes}
                    onChange={(e) => setTimeoutMinutes(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Target Type</label>
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                >
                  <option value="TEAM">TEAM</option>
                  <option value="USER">USER</option>
                  <option value="CHANNEL">CHANNEL</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Target Value *</label>
                <input
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g., platform-oncall or sre-alerts"
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded bg-purple-600 hover:bg-purple-700 text-white font-medium"
                >
                  {createMutation.isPending ? 'Saving...' : 'Save Policy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
