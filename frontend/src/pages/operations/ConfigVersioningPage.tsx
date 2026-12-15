import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchConfigHistory, updateConfig } from '../../api/governance';
import { GitCommit, Search, RotateCcw, Plus, X, ChevronRight } from 'lucide-react';

export function ConfigVersioningPage() {
  const queryClient = useQueryClient();
  const [searchKey, setSearchKey] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ key: '', value: '', description: '', reason: '', tenantId: 'SYSTEM' });

  const { data, isLoading } = useQuery({
    queryKey: ['config-history', searchKey],
    queryFn: () => fetchConfigHistory(searchKey || undefined),
    refetchInterval: 20000,
  });

  const updateMutation = useMutation({
    mutationFn: updateConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['config-history'] });
      setShowForm(false);
      setForm({ key: '', value: '', description: '', reason: '', tenantId: 'SYSTEM' });
    },
  });

  const history = Array.isArray(data) ? data : (data?.content ?? []);

  const handleRollback = (entry: any) => {
    if (!confirm(`Rollback "${entry.configKey}" to: "${entry.previousValue}"?`)) return;
    updateMutation.mutate({
      key: entry.configKey,
      value: entry.previousValue ?? '',
      reason: `Rollback from version changed at ${entry.changedAt}`,
      tenantId: entry.tenantId,
    });
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <GitCommit className="text-teal-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Configuration Versioning</h1>
            <p className="text-sm text-slate-400">Audit and rollback platform configuration changes</p>
          </div>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 px-4 py-2 rounded-lg font-semibold transition-colors">
          <Plus size={18} /> Update Config
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-slate-200 focus:border-teal-500 outline-none"
          placeholder="Filter by config key..."
          value={searchKey}
          onChange={e => setSearchKey(e.target.value)}
        />
      </div>

      {/* History Table */}
      <div className="flex-1 bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col overflow-hidden">
        <div className="p-4 bg-slate-900 border-b border-slate-700">
          <h2 className="font-semibold flex items-center gap-2"><GitCommit size={18} className="text-teal-400" /> Change History</h2>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {isLoading ? (
            <div className="text-center text-slate-500 py-8">Loading history...</div>
          ) : history.length === 0 ? (
            <div className="text-center text-slate-500 py-8">No configuration changes recorded yet.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-300 uppercase bg-slate-900/50 sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-left">Key</th>
                  <th className="px-4 py-3 text-left">Change</th>
                  <th className="px-4 py-3 text-left">Changed By</th>
                  <th className="px-4 py-3 text-left">Reason</th>
                  <th className="px-4 py-3 text-left">Timestamp</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry: any) => (
                  <tr key={entry.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                    <td className="px-4 py-3">
                      <code className="text-teal-400 font-mono text-xs">{entry.configKey}</code>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded font-mono max-w-24 truncate" title={entry.previousValue}>
                          {entry.previousValue ?? 'null'}
                        </span>
                        <ChevronRight size={12} className="text-slate-400 shrink-0" />
                        <span className="bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono max-w-24 truncate" title={entry.newValue}>
                          {entry.newValue}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{entry.changedBy}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs max-w-32 truncate" title={entry.reason}>{entry.reason || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{new Date(entry.changedAt).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {entry.previousValue && (
                        <button onClick={() => handleRollback(entry)}
                          className="flex items-center gap-1 text-xs text-amber-400 hover:bg-amber-400/20 px-2 py-1 rounded transition-colors">
                          <RotateCcw size={12} /> Rollback
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">Update Configuration</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: 'Config Key', key: 'key', placeholder: 'e.g. MAINTENANCE_MODE_ENABLED' },
                { label: 'New Value', key: 'value', placeholder: 'e.g. true' },
                { label: 'Description', key: 'description', placeholder: 'Optional description' },
                { label: 'Reason for Change', key: 'reason', placeholder: 'Why are you making this change?' },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm text-slate-400 mb-1">{label}</label>
                  <input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200"
                    placeholder={placeholder} value={(form as any)[key]}
                    onChange={e => setForm({ ...form, [key]: e.target.value })} />
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => updateMutation.mutate(form)}
                disabled={updateMutation.isPending || !form.key || !form.value}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 rounded font-semibold">
                {updateMutation.isPending ? 'Updating...' : 'Apply Change'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
