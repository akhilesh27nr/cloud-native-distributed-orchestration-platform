import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/client';
import { X, Save, Settings, Play } from 'lucide-react';
import { useAppStore } from '../../../hooks/useAppStore';

interface Props {
  taskId: string;
  onClose: () => void;
}

export function TaskVersionEditor({ taskId, onClose }: Props) {
  const queryClient = useQueryClient();
  const { namespaceId } = useAppStore();
  
  const [formData, setFormData] = useState({
    executionType: 'JAVA_HANDLER',
    queueKey: 'default-queue',
    handlerKey: '',
    timeoutSeconds: 3600,
    maxRetries: 3,
    retryBackoffSeconds: 5,
    maxRetryBackoffSeconds: 300,
    concurrencyPolicy: 'ALLOW'
  });

  const createVersionMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post(`/v1/tasks/${taskId}/versions`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-versions', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task-definitions', namespaceId] });
      onClose();
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createVersionMutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-xl font-bold text-slate-200 flex items-center gap-2">
            <Settings size={20} className="text-blue-400" /> New Task Version
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded text-slate-400">
            <X size={20} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar text-slate-200">
          <form id="version-form" onSubmit={handleSubmit} className="space-y-6">
            
            {/* General Config */}
            <div className="space-y-4 border border-slate-700 p-4 rounded-lg bg-slate-900/30">
              <h3 className="font-semibold text-slate-300 border-b border-slate-700 pb-2">Execution Settings</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-slate-400 mb-1">Execution Type</label>
                  <select 
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.executionType}
                    onChange={e => setFormData({...formData, executionType: e.target.value})}
                  >
                    <option value="JAVA_HANDLER">Java Handler</option>
                    <option value="LOCAL_PROCESS">Local Process</option>
                    <option value="CONTAINER">Container</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Queue Key</label>
                  <input 
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.queueKey}
                    onChange={e => setFormData({...formData, queueKey: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Handler Key (for Java)</label>
                  <input 
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.handlerKey}
                    onChange={e => setFormData({...formData, handlerKey: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Timeout (seconds)</label>
                  <input 
                    type="number"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.timeoutSeconds}
                    onChange={e => setFormData({...formData, timeoutSeconds: Number(e.target.value)})}
                  />
                </div>
              </div>
            </div>

            {/* Retry Policy Config */}
            <div className="space-y-4 border border-slate-700 p-4 rounded-lg bg-slate-900/30">
              <h3 className="font-semibold text-amber-400 border-b border-slate-700 pb-2 flex items-center gap-2">
                <Play size={16} /> Retry Policy Configuration
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-slate-400 mb-1">Max Retries</label>
                  <input 
                    type="number"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.maxRetries}
                    onChange={e => setFormData({...formData, maxRetries: Number(e.target.value)})}
                    min={0} max={100}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Initial Backoff (seconds)</label>
                  <input 
                    type="number"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.retryBackoffSeconds}
                    onChange={e => setFormData({...formData, retryBackoffSeconds: Number(e.target.value)})}
                    min={1}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Max Backoff (seconds)</label>
                  <input 
                    type="number"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.maxRetryBackoffSeconds}
                    onChange={e => setFormData({...formData, maxRetryBackoffSeconds: Number(e.target.value)})}
                    min={1}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Concurrency Policy</label>
                  <select 
                    className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2"
                    value={formData.concurrencyPolicy}
                    onChange={e => setFormData({...formData, concurrencyPolicy: e.target.value})}
                  >
                    <option value="ALLOW">Allow Concurrent</option>
                    <option value="FORBID">Forbid Concurrent</option>
                    <option value="REPLACE">Replace Running</option>
                  </select>
                </div>
              </div>
            </div>

          </form>
        </div>
        
        <div className="p-4 border-t border-slate-700 bg-slate-900 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 font-semibold text-slate-300 hover:bg-slate-700 rounded transition-colors">
            Cancel
          </button>
          <button 
            type="submit" 
            form="version-form"
            disabled={createVersionMutation.isPending}
            className="px-4 py-2 font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors flex items-center gap-2"
          >
            <Save size={18} /> {createVersionMutation.isPending ? 'Publishing...' : 'Publish Version'}
          </button>
        </div>
      </div>
    </div>
  );
}
