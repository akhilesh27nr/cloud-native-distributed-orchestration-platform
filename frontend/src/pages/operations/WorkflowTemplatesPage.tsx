import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchTemplates, createTemplate, cloneTemplate, publishTemplate, deleteTemplate } from '../../api/scalability';
import type { WorkflowTemplate } from '../../api/scalability';
import { FileCode2, Plus, Copy, Trash2, Globe, Lock, X, Play, Tag } from 'lucide-react';

export function WorkflowTemplatesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Partial<WorkflowTemplate>>({
    name: '', description: '', category: 'General', tags: '[]', definitionJson: '{}', published: false
  });

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['workflow-templates'],
    queryFn: fetchTemplates,
  });

  const createMutation = useMutation({
    mutationFn: (t: any) => createTemplate(t as WorkflowTemplate),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['workflow-templates'] }); setShowForm(false); }
  });

  const cloneMutation = useMutation({
    mutationFn: (id: string) => cloneTemplate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workflow-templates'] })
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, published }: { id: string, published: boolean }) => publishTemplate(id, published),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workflow-templates'] })
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTemplate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workflow-templates'] })
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <FileCode2 className="text-sky-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Workflow Templates</h1>
            <p className="text-sm text-slate-400">Create, version, and share reusable workflow definitions</p>
          </div>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 px-4 py-2 rounded-lg font-semibold">
          <Plus size={18} /> New Template
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="text-center text-slate-500 py-12 col-span-full">Loading templates...</div>
        ) : (
          (templates as WorkflowTemplate[]).map(t => (
            <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col gap-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-slate-100">{t.name}</h3>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">v{t.templateVersion}</div>
                </div>
                <button onClick={() => toggleMutation.mutate({ id: t.id!, published: !t.published })}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold border transition-colors ${t.published ? 'bg-sky-500/20 text-sky-400 border-sky-500/30 hover:bg-sky-500/30' : 'bg-slate-700 text-slate-400 border-slate-600 hover:bg-slate-600'}`}>
                  {t.published ? <><Globe size={12} /> Public</> : <><Lock size={12} /> Private</>}
                </button>
              </div>

              <p className="text-sm text-slate-400 line-clamp-2 min-h-[40px]">{t.description || 'No description provided.'}</p>

              <div className="flex flex-wrap gap-2 text-xs mb-2">
                <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-300">{t.category}</span>
                {(() => {
                  try {
                    return JSON.parse(t.tags || '[]').map((tag: string, i: number) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-slate-700 text-slate-400 flex items-center gap-1"><Tag size={10} />{tag}</span>
                    ));
                  } catch { return null; }
                })()}
              </div>

              <div className="flex justify-between items-center text-xs text-slate-500 pt-3 border-t border-slate-700 mt-auto">
                <span>By {t.createdBy}</span>
                <span>Used {t.useCount} times</span>
              </div>

              <div className="flex gap-2 mt-2">
                <button className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors">
                  <Play size={14} /> Use
                </button>
                <button onClick={() => cloneMutation.mutate(t.id!)} className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 transition-colors" title="Clone Template">
                  <Copy size={16} />
                </button>
                <button onClick={() => deleteMutation.mutate(t.id!)} className="p-1.5 bg-slate-700 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 rounded-lg transition-colors" title="Delete Template">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg">New Workflow Template</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-700 rounded text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar space-y-4">
              <div><label className="block text-sm text-slate-400 mb-1">Name</label><input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="block text-sm text-slate-400 mb-1">Description</label><textarea className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 h-20" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm text-slate-400 mb-1">Category</label><input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></div>
                <div><label className="block text-sm text-slate-400 mb-1">Tags (JSON Array)</label><input className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-xs" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} /></div>
              </div>
              <div><label className="block text-sm text-slate-400 mb-1">Workflow Definition (JSON)</label><textarea className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-xs h-40" value={form.definitionJson} onChange={e => setForm({ ...form, definitionJson: e.target.value })} /></div>
              <div className="flex items-center gap-2 mt-2">
                <input type="checkbox" id="published" checked={form.published} onChange={e => setForm({ ...form, published: e.target.checked })} className="w-4 h-4 rounded border-slate-600 bg-slate-900" />
                <label htmlFor="published" className="text-sm text-slate-300">Publish template to all tenants</label>
              </div>
            </div>
            <div className="p-4 border-t border-slate-700 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded">Cancel</button>
              <button onClick={() => createMutation.mutate(form)} disabled={createMutation.isPending || !form.name} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 rounded font-semibold">Save Template</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
