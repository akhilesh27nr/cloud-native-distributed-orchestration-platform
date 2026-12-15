import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchFeatureFlags, createFeatureFlag, toggleFeatureFlag, deleteFeatureFlag } from '../../api/features';
import type { FeatureFlag } from '../../api/features';
import { Flag, Plus, ToggleLeft, ToggleRight, Trash2, X, Zap, Clock, Users } from 'lucide-react';

const FLAG_TYPE_COLORS: Record<string, string> = {
  GLOBAL: 'bg-blue-500/20 text-blue-400',
  TENANT_SPECIFIC: 'bg-purple-500/20 text-purple-400',
  PERCENTAGE_ROLLOUT: 'bg-amber-500/20 text-amber-400',
  SCHEDULED: 'bg-pink-500/20 text-pink-400',
};

export function FeatureFlagsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'ENABLED' | 'DISABLED'>('ALL');
  const [form, setForm] = useState({
    flagKey: '',
    name: '',
    description: '',
    flagType: 'GLOBAL' as FeatureFlag['flagType'],
    environment: 'ALL',
    rolloutPercentage: 100,
    activationAt: '',
    expirationAt: '',
  });

  const { data: flags = [], isLoading } = useQuery({
    queryKey: ['feature-flags'],
    queryFn: fetchFeatureFlags,
    refetchInterval: 15000,
  });

  const createMutation = useMutation({
    mutationFn: createFeatureFlag,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
      setShowForm(false);
      setForm({ flagKey: '', name: '', description: '', flagType: 'GLOBAL', environment: 'ALL', rolloutPercentage: 100, activationAt: '', expirationAt: '' });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => toggleFeatureFlag(id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feature-flags'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteFeatureFlag,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feature-flags'] }),
  });

  const filtered = flags.filter((f: FeatureFlag) => {
    if (filter === 'ENABLED') return f.enabled;
    if (filter === 'DISABLED') return !f.enabled;
    return true;
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Flag className="text-amber-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Feature Flag Management</h1>
            <p className="text-sm text-slate-400">Centrally control feature rollouts, per tenant and environment</p>
          </div>
        </div>
        <div className="flex gap-2 ml-auto">
          {(['ALL', 'ENABLED', 'DISABLED'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${filter === f ? 'bg-amber-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
              {f}
            </button>
          ))}
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 px-4 py-2 rounded-lg font-semibold transition-colors ml-2">
            <Plus size={18} /> New Flag
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="text-center text-slate-500 py-12">Loading feature flags...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-slate-500 py-12">No feature flags found. Create one to get started.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((flag: FeatureFlag) => {
              const isScheduled = flag.activationAt || flag.expirationAt;
              return (
                <div key={flag.id} className={`bg-slate-800 border rounded-xl p-4 flex flex-col gap-3 transition-all ${flag.enabled ? 'border-amber-500/30' : 'border-slate-700'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-100 truncate">{flag.name}</h3>
                      <code className="text-xs text-amber-400 font-mono">{flag.flagKey}</code>
                    </div>
                    <button onClick={() => toggleMutation.mutate({ id: flag.id, enabled: !flag.enabled })}
                      className="shrink-0 focus:outline-none hover:scale-110 transition-transform">
                      {flag.enabled
                        ? <ToggleRight size={32} className="text-amber-400" />
                        : <ToggleLeft size={32} className="text-slate-500" />}
                    </button>
                  </div>

                  {flag.description && <p className="text-sm text-slate-400 line-clamp-2">{flag.description}</p>}

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded font-bold ${FLAG_TYPE_COLORS[flag.flagType] ?? 'bg-slate-500/20 text-slate-400'}`}>{flag.flagType}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-300 flex items-center gap-1"><Zap size={10} />{flag.environment}</span>
                    {flag.flagType === 'PERCENTAGE_ROLLOUT' && (
                      <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-300 flex items-center gap-1"><Users size={10} />{flag.rolloutPercentage}% rollout</span>
                    )}
                    {isScheduled && (
                      <span className="px-2 py-0.5 rounded bg-pink-500/20 text-pink-400 flex items-center gap-1"><Clock size={10} />Scheduled</span>
                    )}
                  </div>

                  {flag.activationAt && <div className="text-xs text-slate-400">Activates: {new Date(flag.activationAt).toLocaleString()}</div>}
                  {flag.expirationAt && <div className="text-xs text-slate-400">Expires: {new Date(flag.expirationAt).toLocaleString()}</div>}

                  <div className="flex justify-between items-center pt-1 border-t border-slate-700 mt-auto">
                    <span className="text-xs text-slate-500">By: {flag.createdBy ?? 'system'}</span>
                    <button onClick={() => deleteMutation.mutate(flag.id)}
                      className="p-1 text-rose-400 hover:bg-rose-400/20 rounded transition-colors">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg flex items-center gap-2"><Flag size={18} className="text-amber-400" /> New Feature Flag</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              {[
                { label: 'Flag Key (unique identifier)', key: 'flagKey', placeholder: 'e.g. enable_new_checkout_flow' },
                { label: 'Display Name', key: 'name', placeholder: 'e.g. New Checkout Flow' },
                { label: 'Description', key: 'description', placeholder: 'What does this flag control?' },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm text-slate-400 mb-1">{label}</label>
                  <input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    placeholder={placeholder} value={(form as any)[key]}
                    onChange={e => setForm({ ...form, [key]: e.target.value })} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Type</label>
                  <select className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={form.flagType} onChange={e => setForm({ ...form, flagType: e.target.value as FeatureFlag['flagType'] })}>
                    <option value="GLOBAL">Global</option>
                    <option value="TENANT_SPECIFIC">Tenant Specific</option>
                    <option value="PERCENTAGE_ROLLOUT">Percentage Rollout</option>
                    <option value="SCHEDULED">Scheduled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Environment</label>
                  <select className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={form.environment} onChange={e => setForm({ ...form, environment: e.target.value })}>
                    <option value="ALL">All</option>
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                    <option value="development">Development</option>
                  </select>
                </div>
              </div>
              {form.flagType === 'PERCENTAGE_ROLLOUT' && (
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Rollout Percentage: {form.rolloutPercentage}%</label>
                  <input type="range" min={0} max={100} value={form.rolloutPercentage}
                    className="w-full accent-amber-400"
                    onChange={e => setForm({ ...form, rolloutPercentage: Number(e.target.value) })} />
                </div>
              )}
              {form.flagType === 'SCHEDULED' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Activation Time</label>
                    <input type="datetime-local" className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                      value={form.activationAt} onChange={e => setForm({ ...form, activationAt: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Expiration Time</label>
                    <input type="datetime-local" className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                      value={form.expirationAt} onChange={e => setForm({ ...form, expirationAt: e.target.value })} />
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending || !form.flagKey || !form.name}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 rounded font-semibold">
                {createMutation.isPending ? 'Creating...' : 'Create Flag'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
