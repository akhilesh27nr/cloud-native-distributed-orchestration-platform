import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchNamespaces, createNamespace, updateNamespace, archiveNamespace } from '../../api/namespaces';
import type { Namespace } from '../../api/namespaces';
import { FolderTree, Plus, Archive, Edit, Save, X } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

export function NamespaceAdminPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Namespace>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['namespaces', page],
    queryFn: () => fetchNamespaces(page, 20),
  });

  const createMutation = useMutation({
    mutationFn: createNamespace,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['namespaces'] });
      setIsCreating(false);
      setFormData({});
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, namespace }: { id: string, namespace: Partial<Namespace> }) => updateNamespace(id, namespace),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['namespaces'] });
      setEditingId(null);
      setFormData({});
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveNamespace,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['namespaces'] });
    },
  });

  const handleEdit = (namespace: Namespace) => {
    setEditingId(namespace.id);
    setFormData(namespace);
  };

  const handleSave = () => {
    if (isCreating) {
      createMutation.mutate(formData);
    } else if (editingId) {
      updateMutation.mutate({ id: editingId, namespace: formData });
    }
  };

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FolderTree className="text-blue-400" size={28} />
            <h1 className="text-2xl font-bold">Namespace Administration</h1>
          </div>
          <button 
            onClick={() => { setIsCreating(true); setFormData({ enabled: true }); setEditingId(null); }}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2"
          >
            <Plus size={18} /> New Namespace
          </button>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold flex items-center gap-2">
              <FolderTree size={18} /> Namespaces
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
            {isLoading ? (
              <div className="text-center text-slate-500 py-8">Loading namespaces...</div>
            ) : (
              <table className="w-full text-left text-sm text-slate-400">
                <thead className="text-xs text-slate-300 uppercase bg-slate-900/50">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Key</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Tenant ID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 rounded-tr-lg">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isCreating && (
                    <tr className="border-b border-slate-700 bg-slate-700/20">
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="namespace-key" value={formData.key || ''} onChange={e => setFormData({...formData, key: e.target.value})} />
                      </td>
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="Name" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
                      </td>
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="Description" value={formData.description || ''} onChange={e => setFormData({...formData, description: e.target.value})} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-500 italic">Inherited</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-400">ACTIVE</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-500 italic">Auto-generated</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button onClick={handleSave} className="p-1 hover:text-emerald-400" title="Save"><Save size={16}/></button>
                          <button onClick={() => setIsCreating(false)} className="p-1 hover:text-rose-400" title="Cancel"><X size={16}/></button>
                        </div>
                      </td>
                    </tr>
                  )}
                  {data?.items.map(namespace => (
                    <tr key={namespace.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-mono text-cyan-400 text-xs">
                        {editingId === namespace.id ? (
                          <span className="text-slate-500">{namespace.key} (immutable)</span>
                        ) : namespace.key}
                      </td>
                      <td className="px-4 py-3 text-slate-200 font-medium">
                        {editingId === namespace.id ? (
                          <input className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
                        ) : namespace.name}
                      </td>
                      <td className="px-4 py-3 text-slate-200 font-medium">
                        {editingId === namespace.id ? (
                          <input className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.description || ''} onChange={e => setFormData({...formData, description: e.target.value})} />
                        ) : namespace.description}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-indigo-300 truncate max-w-[120px]" title={namespace.tenantId}>
                        {namespace.tenantId}
                      </td>
                      <td className="px-4 py-3">
                        {editingId === namespace.id ? (
                          <select className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.enabled ? 'true' : 'false'} onChange={e => setFormData({...formData, enabled: e.target.value === 'true'})}>
                            <option value="true">ACTIVE</option>
                            <option value="false">ARCHIVED</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                            namespace.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'
                          }`}>
                            {namespace.enabled ? 'ACTIVE' : 'ARCHIVED'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {namespace.createdAt ? new Date(namespace.createdAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        {editingId === namespace.id ? (
                          <div className="flex gap-2">
                            <button onClick={handleSave} className="p-1 text-emerald-400 hover:bg-emerald-400/20 rounded"><Save size={16}/></button>
                            <button onClick={() => setEditingId(null)} className="p-1 text-slate-400 hover:bg-slate-700 rounded"><X size={16}/></button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button onClick={() => handleEdit(namespace)} className="p-1 text-indigo-400 hover:bg-indigo-400/20 rounded" title="Edit"><Edit size={16}/></button>
                            {namespace.enabled && (
                              <button onClick={() => archiveMutation.mutate(namespace.id)} className="p-1 text-slate-400 hover:bg-slate-400/20 rounded" title="Archive"><Archive size={16}/></button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
