import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchEnvironments, createEnvironment, updateEnvironment } from '../../api/scalability';
import type { PlatformEnvironment } from '../../api/scalability';
import { Layers, Plus, Activity, Edit2, Users, ShoppingCart, Server, X } from 'lucide-react';

const ENV_COLORS: Record<string, string> = {
  HEALTHY: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  DEGRADED: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  OFFLINE: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
  MAINTENANCE: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

const TYPE_COLORS: Record<string, string> = {
  PRODUCTION: 'text-rose-400',
  STAGING: 'text-amber-400',
  QA: 'text-teal-400',
  TESTING: 'text-sky-400',
  DEVELOPMENT: 'text-slate-400',
};

export function EnvironmentManagementPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingEnv, setEditingEnv] = useState<PlatformEnvironment | null>(null);
  const [form, setForm] = useState<Partial<PlatformEnvironment>>({
    name: '', envType: 'DEVELOPMENT', status: 'HEALTHY', currentVersion: '1.0.0', region: 'local', baseUrl: 'https://', activeWorkers: 0, activeUsers: 0, activeOrders: 0, notes: ''
  });

  const { data: envs = [], isLoading } = useQuery({ queryKey: ['environments'], queryFn: fetchEnvironments, refetchInterval: 30000 });

  const createMutation = useMutation({ mutationFn: (e: any) => createEnvironment(e), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['environments'] }); setShowForm(false); } });
  const updateMutation = useMutation({ mutationFn: ({ id, e }: { id: string, e: any }) => updateEnvironment(id, e), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['environments'] }); setEditingEnv(null); } });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Layers className="text-fuchsia-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Environment Management</h1>
            <p className="text-sm text-slate-400">Manage multiple deployments (Dev, Test, Stage, Prod)</p>
          </div>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-fuchsia-600 hover:bg-fuchsia-700 px-4 py-2 rounded-lg font-semibold">
          <Plus size={18} /> New Environment
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {isLoading ? (
          <div className="text-center text-slate-500 py-12 col-span-full">Loading environments...</div>
        ) : (
          (envs as PlatformEnvironment[]).map(env => (
            <div key={env.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col gap-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xl text-slate-100">{env.name}</h3>
                    <span className={`text-xs px-2 py-0.5 border rounded font-bold ${ENV_COLORS[env.status] ?? ENV_COLORS.HEALTHY}`}>{env.status}</span>
                  </div>
                  <div className={`text-sm font-semibold mt-1 ${TYPE_COLORS[env.envType] ?? 'text-slate-400'}`}>{env.envType}</div>
                </div>
                <button onClick={() => setEditingEnv(env)} className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 transition-colors">
                  <Edit2 size={16} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-900 rounded-lg p-3 text-center">
                  <Server size={18} className="mx-auto mb-1 text-slate-400" />
                  <div className="text-lg font-bold">{env.activeWorkers}</div>
                  <div className="text-xs text-slate-500">Workers</div>
                </div>
                <div className="bg-slate-900 rounded-lg p-3 text-center">
                  <Users size={18} className="mx-auto mb-1 text-slate-400" />
                  <div className="text-lg font-bold">{env.activeUsers}</div>
                  <div className="text-xs text-slate-500">Active Users</div>
                </div>
                <div className="bg-slate-900 rounded-lg p-3 text-center">
                  <ShoppingCart size={18} className="mx-auto mb-1 text-slate-400" />
                  <div className="text-lg font-bold">{env.activeOrders}</div>
                  <div className="text-xs text-slate-500">Live Orders</div>
                </div>
              </div>

              <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-slate-400">Version:</span><span className="font-mono text-fuchsia-400 font-bold">{env.currentVersion}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Region:</span><span className="text-slate-200">{env.region}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">URL:</span><a href={env.baseUrl} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">{env.baseUrl}</a></div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Editor Modal */}
      {(showForm || editingEnv) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">{editingEnv ? 'Edit Environment' : 'New Environment'}</h2>
              <button onClick={() => { setShowForm(false); setEditingEnv(null); }} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: 'Environment Name', key: 'name', type: 'text' },
                { label: 'Current Version', key: 'currentVersion', type: 'text' },
                { label: 'Base URL', key: 'baseUrl', type: 'text' },
                { label: 'Region', key: 'region', type: 'text' },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <label className="block text-sm text-slate-400 mb-1">{label}</label>
                  <input type={type} className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={((editingEnv ?? form) as any)[key] ?? ''}
                    onChange={e => editingEnv ? setEditingEnv({ ...editingEnv, [key]: e.target.value } as any) : setForm({ ...form, [key]: e.target.value })} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Environment Type</label>
                  <select className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={(editingEnv ?? form).envType} onChange={e => editingEnv ? setEditingEnv({ ...editingEnv, envType: e.target.value as any }) : setForm({ ...form, envType: e.target.value as any })}>
                    {Object.keys(TYPE_COLORS).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Status</label>
                  <select className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    value={(editingEnv ?? form).status} onChange={e => editingEnv ? setEditingEnv({ ...editingEnv, status: e.target.value as any }) : setForm({ ...form, status: e.target.value as any })}>
                    {Object.keys(ENV_COLORS).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => { setShowForm(false); setEditingEnv(null); }} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => editingEnv ? updateMutation.mutate({ id: editingEnv.id!, e: editingEnv }) : createMutation.mutate(form)}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="px-4 py-2 bg-fuchsia-600 hover:bg-fuchsia-700 rounded font-semibold">
                Save Environment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
