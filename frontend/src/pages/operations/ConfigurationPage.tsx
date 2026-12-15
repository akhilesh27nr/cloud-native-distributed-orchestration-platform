import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchConfigs, updateConfig } from '../../api/config';
import { Settings, Save, AlertCircle } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

export function ConfigurationPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  const { data: configs, isLoading } = useQuery({
    queryKey: ['platform-configs'],
    queryFn: fetchConfigs,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, value }: { id: string, value: string }) => updateConfig(id, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform-configs'] });
      setEditingId(null);
    },
  });

  const handleEdit = (id: string, currentValue: string) => {
    setEditingId(id);
    setEditValue(currentValue);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({ id, value: editValue });
  };

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <Settings className="text-indigo-400" size={28} />
          <h1 className="text-2xl font-bold">Platform Configuration</h1>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold flex items-center gap-2">
              Global Variables
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            {isLoading ? (
              <div className="text-center text-slate-500 py-8">Loading configurations...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {configs?.map(config => (
                  <div key={config.id} className="bg-slate-900 border border-slate-700 p-4 rounded-lg shadow flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-indigo-400 font-mono text-sm mb-1">{config.configKey}</h3>
                      <p className="text-xs text-slate-400 mb-4">{config.description}</p>
                    </div>
                    
                    <div className="flex items-end justify-between">
                      <div className="flex-1 mr-4">
                        <label className="text-[10px] uppercase text-slate-500 font-bold tracking-wider mb-1 block">Value</label>
                        {editingId === config.id ? (
                          <input 
                            type="text" 
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="w-full bg-slate-800 border border-indigo-500 rounded px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        ) : (
                          <div className="w-full bg-slate-800/50 border border-slate-700 rounded px-3 py-1.5 font-mono text-emerald-400">
                            {config.configValue}
                          </div>
                        )}
                      </div>
                      
                      <div>
                        {editingId === config.id ? (
                          <div className="flex gap-2">
                            <button 
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors text-sm"
                            >
                              Cancel
                            </button>
                            <button 
                              onClick={() => handleSave(config.id)}
                              disabled={updateMutation.isPending}
                              className="px-3 py-1.5 rounded bg-indigo-600 text-white hover:bg-indigo-700 transition-colors text-sm flex items-center gap-1"
                            >
                              <Save size={16} /> Save
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => handleEdit(config.id, config.configValue)}
                            className="px-4 py-1.5 rounded border border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors text-sm"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-800 flex justify-between text-[10px] text-slate-500">
                      <span>Last updated by: {config.updatedBy}</span>
                      <span>{new Date(config.updatedAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
