import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchUpgrades, fetchCurrentVersion, planUpgrade, startUpgrade, completeUpgrade, rollbackUpgrade } from '../../api/scalability';
import type { PlatformUpgrade } from '../../api/scalability';
import { ArrowUpCircle, CheckCircle2, XCircle, AlertTriangle, Play, RotateCcw, Plus, X } from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  PLANNED: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  IN_PROGRESS: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  SUCCEEDED: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  FAILED: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
  ROLLED_BACK: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

export function UpgradeCenterPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Partial<PlatformUpgrade>>({ fromVersion: '', toVersion: '', environment: 'production', releaseNotes: '' });

  const { data: currentVersion } = useQuery({ queryKey: ['current-version'], queryFn: fetchCurrentVersion });
  const { data: history, isLoading } = useQuery({ queryKey: ['upgrades'], queryFn: () => fetchUpgrades(0, 20), refetchInterval: 15000 });

  const planMutation = useMutation({ mutationFn: (u: any) => planUpgrade(u), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['upgrades'] }); setShowForm(false); } });
  const startMutation = useMutation({ mutationFn: startUpgrade, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['upgrades'] }) });
  const completeMutation = useMutation({ mutationFn: ({ id, success, reason }: any) => completeUpgrade(id, success, reason), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['upgrades'] }); queryClient.invalidateQueries({ queryKey: ['current-version'] }); } });
  const rollbackMutation = useMutation({ mutationFn: rollbackUpgrade, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['upgrades'] }); queryClient.invalidateQueries({ queryKey: ['current-version'] }); } });

  const upgrades = Array.isArray(history) ? history : (history?.content ?? []);

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ArrowUpCircle className="text-violet-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Platform Upgrade Center</h1>
            <p className="text-sm text-slate-400">Plan, execute, and monitor platform version upgrades</p>
          </div>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 px-4 py-2 rounded-lg font-semibold">
          <Plus size={18} /> Plan Upgrade
        </button>
      </div>

      <div className="bg-gradient-to-r from-violet-900/30 to-indigo-900/30 border border-violet-500/30 rounded-xl p-6 shadow-lg flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-violet-300 uppercase tracking-wider mb-1">Current Production Version</h2>
          <div className="text-4xl font-black text-violet-400">{currentVersion?.currentVersion ?? 'Loading...'}</div>
          <div className="text-sm text-slate-400 mt-2">Deployed: {currentVersion?.deployedAt ? new Date(currentVersion.deployedAt).toLocaleString() : 'Unknown'}</div>
        </div>
        <div className="hidden md:block">
          <ArrowUpCircle size={80} className="text-violet-500/20" />
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col flex-1 overflow-hidden">
        <div className="p-4 bg-slate-900 border-b border-slate-700 font-semibold text-slate-200">Upgrade History & Planned Rollouts</div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {isLoading ? (
            <div className="text-center text-slate-500 py-8">Loading history...</div>
          ) : upgrades.length === 0 ? (
            <div className="text-center text-slate-500 py-8">No upgrades recorded.</div>
          ) : (
            upgrades.map((u: PlatformUpgrade) => (
              <div key={u.id} className={`border rounded-lg p-4 flex flex-col gap-3 ${u.status === 'IN_PROGRESS' ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-700 bg-slate-900'}`}>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold border ${STATUS_COLORS[u.status!] ?? STATUS_COLORS.PLANNED}`}>{u.status}</span>
                    <span className="font-mono text-slate-300 font-bold">{u.fromVersion} <ArrowUpCircle size={14} className="inline mx-1 text-slate-500" /> {u.toVersion}</span>
                    <span className="text-xs px-2 py-0.5 bg-slate-700 rounded">{u.environment}</span>
                  </div>
                  <div className="text-xs text-slate-500">{u.createdAt ? new Date(u.createdAt).toLocaleString() : ''}</div>
                </div>

                <div className="text-sm text-slate-400">{u.migrationStatus || 'No migration status reported.'}</div>

                {/* Actions for in-progress or planned */}
                {u.status === 'PLANNED' && (
                  <div className="flex gap-2 pt-2 border-t border-slate-700">
                    <button onClick={() => startMutation.mutate(u.id!)} className="flex items-center gap-2 text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1.5 rounded-lg font-semibold text-white">
                      <Play size={14} /> Start Upgrade
                    </button>
                  </div>
                )}
                {u.status === 'IN_PROGRESS' && (
                  <div className="flex gap-2 pt-2 border-t border-slate-700">
                    <button onClick={() => completeMutation.mutate({ id: u.id!, success: true })} className="flex items-center gap-2 text-sm bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg font-semibold text-white">
                      <CheckCircle2 size={14} /> Mark Successful
                    </button>
                    <button onClick={() => completeMutation.mutate({ id: u.id!, success: false, reason: 'Manual abort' })} className="flex items-center gap-2 text-sm bg-rose-600 hover:bg-rose-700 px-3 py-1.5 rounded-lg font-semibold text-white">
                      <XCircle size={14} /> Mark Failed
                    </button>
                  </div>
                )}
                {u.status === 'FAILED' && (
                  <div className="flex gap-2 pt-2 border-t border-slate-700">
                    <button onClick={() => rollbackMutation.mutate(u.id!)} className="flex items-center gap-2 text-sm bg-slate-600 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-semibold text-white">
                      <RotateCcw size={14} /> Trigger Rollback
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">Plan Platform Upgrade</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm text-slate-400 mb-1">From Version</label><input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200" value={form.fromVersion} onChange={e => setForm({ ...form, fromVersion: e.target.value })} /></div>
                <div><label className="block text-sm text-slate-400 mb-1">To Version</label><input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200" value={form.toVersion} onChange={e => setForm({ ...form, toVersion: e.target.value })} /></div>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Environment</label>
                <select className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200" value={form.environment} onChange={e => setForm({ ...form, environment: e.target.value })}>
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="qa">QA</option>
                </select>
              </div>
              <div><label className="block text-sm text-slate-400 mb-1">Release Notes</label><textarea className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 h-24" value={form.releaseNotes} onChange={e => setForm({ ...form, releaseNotes: e.target.value })} /></div>
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => planMutation.mutate(form)} disabled={planMutation.isPending || !form.fromVersion || !form.toVersion} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 rounded font-semibold">Plan Upgrade</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
