import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchTenants, createTenant, updateTenant, disableTenant } from '../../api/tenants';
import type { Tenant } from '../../api/tenants';
import { Users, Plus, ShieldOff, Edit, Save, X, Building2 } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

export function TenantManagementPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Tenant>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['tenants', page],
    queryFn: () => fetchTenants(page, 20),
  });

  const createMutation = useMutation({
    mutationFn: createTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setIsCreating(false);
      setFormData({});
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, tenant }: { id: string, tenant: Partial<Tenant> }) => updateTenant(id, tenant),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setEditingId(null);
      setFormData({});
    },
  });

  const disableMutation = useMutation({
    mutationFn: disableTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });

  const handleEdit = (tenant: Tenant) => {
    setEditingId(tenant.id);
    setFormData(tenant);
  };

  const handleSave = () => {
    if (isCreating) {
      createMutation.mutate(formData);
    } else if (editingId) {
      updateMutation.mutate({ id: editingId, tenant: formData });
    }
  };

  return (
    <RequireRole roles={['SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="text-indigo-400" size={28} />
            <h1 className="text-2xl font-bold">Tenant Management</h1>
          </div>
          <button 
            onClick={() => { setIsCreating(true); setFormData({}); setEditingId(null); }}
            className="bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2"
          >
            <Plus size={18} /> New Tenant
          </button>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold flex items-center gap-2">
              <Users size={18} /> Registered Tenants
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
            {isLoading ? (
              <div className="text-center text-slate-500 py-8">Loading tenants...</div>
            ) : (
              <table className="w-full text-left text-sm text-slate-400">
                <thead className="text-xs text-slate-300 uppercase bg-slate-900/50">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Key</th>
                    <th className="px-4 py-3">Display Name</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Region</th>
                    <th className="px-4 py-3">Created At</th>
                    <th className="px-4 py-3 rounded-tr-lg">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isCreating && (
                    <tr className="border-b border-slate-700 bg-slate-700/20">
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="tenant-key" value={formData.key || ''} onChange={e => setFormData({...formData, key: e.target.value})} />
                      </td>
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="Display Name" value={formData.displayName || ''} onChange={e => setFormData({...formData, displayName: e.target.value})} />
                      </td>
                      <td className="px-4 py-3">
                        <select className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" value={formData.status || 'ACTIVE'} onChange={e => setFormData({...formData, status: e.target.value})}>
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="DISABLED">DISABLED</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200" placeholder="us-east" value={formData.homeRegion || ''} onChange={e => setFormData({...formData, homeRegion: e.target.value})} />
                      </td>
                      <td className="px-4 py-3 text-slate-500 italic">Auto-generated</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button onClick={handleSave} className="p-1 hover:text-emerald-400" title="Save"><Save size={16}/></button>
                          <button onClick={() => setIsCreating(false)} className="p-1 hover:text-rose-400" title="Cancel"><X size={16}/></button>
                        </div>
                      </td>
                    </tr>
                  )}
                  {data?.items.map(tenant => (
                    <tr key={tenant.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-mono text-cyan-400 text-xs">
                        {editingId === tenant.id ? (
                          <span className="text-slate-500">{tenant.key} (immutable)</span>
                        ) : tenant.key}
                      </td>
                      <td className="px-4 py-3 text-slate-200 font-medium">
                        {editingId === tenant.id ? (
                          <input className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.displayName || ''} onChange={e => setFormData({...formData, displayName: e.target.value})} />
                        ) : tenant.displayName}
                      </td>
                      <td className="px-4 py-3">
                        {editingId === tenant.id ? (
                          <select className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.status || ''} onChange={e => setFormData({...formData, status: e.target.value})}>
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="DISABLED">DISABLED</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                            tenant.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            {tenant.status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editingId === tenant.id ? (
                          <input className="w-full bg-slate-800 border border-indigo-500 rounded px-2 py-1 text-sm text-slate-200" value={formData.homeRegion || ''} onChange={e => setFormData({...formData, homeRegion: e.target.value})} />
                        ) : tenant.homeRegion}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        {editingId === tenant.id ? (
                          <div className="flex gap-2">
                            <button onClick={handleSave} className="p-1 text-emerald-400 hover:bg-emerald-400/20 rounded"><Save size={16}/></button>
                            <button onClick={() => setEditingId(null)} className="p-1 text-slate-400 hover:bg-slate-700 rounded"><X size={16}/></button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button onClick={() => handleEdit(tenant)} className="p-1 text-indigo-400 hover:bg-indigo-400/20 rounded" title="Edit"><Edit size={16}/></button>
                            {tenant.status === 'ACTIVE' && (
                              <button onClick={() => disableMutation.mutate(tenant.id)} className="p-1 text-rose-400 hover:bg-rose-400/20 rounded" title="Disable"><ShieldOff size={16}/></button>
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
