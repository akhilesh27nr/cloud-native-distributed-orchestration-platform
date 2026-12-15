import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { fetchTaskVersions } from '../../api/tasks';
import { FileCode2, History, Eye, Play, Plus } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { useAppStore } from '../../hooks/useAppStore';
import { TaskVersionEditor } from './components/TaskVersionEditor';

export function TaskDefinitionAdminPage() {
  const { namespaceId } = useAppStore();
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['task-definitions', namespaceId],
    queryFn: async () => {
      if (!namespaceId) return { items: [] };
      const { data } = await apiClient.get('/v1/tasks', { params: { namespaceId } });
      return data;
    },
    enabled: !!namespaceId
  });

  const { data: versions, isLoading: versionsLoading } = useQuery({
    queryKey: ['task-versions', selectedTask],
    queryFn: () => fetchTaskVersions(selectedTask!),
    enabled: !!selectedTask
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'OPERATOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <FileCode2 className="text-blue-400" size={28} />
          <h1 className="text-2xl font-bold">Task Definitions & Versions</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full min-h-[500px]">
          {/* Left Panel: Task Definitions */}
          <div className="border border-slate-700 bg-slate-800 rounded-xl shadow-lg flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700">
              <h2 className="font-semibold flex items-center gap-2">
                <FileCode2 size={18} /> Registered Tasks
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
              {!namespaceId ? (
                <div className="text-center text-amber-500 py-8">Please select a namespace first.</div>
              ) : isLoading ? (
                <div className="text-center text-slate-500 py-8">Loading tasks...</div>
              ) : tasks?.items.length === 0 ? (
                <div className="text-center text-slate-500 py-8">No tasks found.</div>
              ) : (
                <div className="space-y-2">
                  {tasks?.items.map((task: any) => (
                    <div 
                      key={task.id} 
                      onClick={() => setSelectedTask(task.id)}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedTask === task.id 
                          ? 'bg-blue-500/20 border-blue-500/50' 
                          : 'bg-slate-900 border-slate-700 hover:bg-slate-700/50'
                      }`}
                    >
                      <h3 className="font-bold text-slate-200">{task.name || task.taskKey}</h3>
                      <p className="text-xs text-slate-400 mb-2">{task.description || 'No description'}</p>
                      <div className="flex gap-3 text-xs">
                        <span className="bg-slate-800 px-2 py-0.5 rounded border border-slate-600">Key: {task.taskKey}</span>
                        {task.currentVersion && (
                          <span className="bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded font-bold">v{task.currentVersion.versionNumber} (Active)</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Versions */}
          <div className="border border-slate-700 bg-slate-800 rounded-xl shadow-lg flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-semibold flex items-center gap-2">
                <History size={18} /> Version History
              </h2>
              {selectedTask && (
                <button 
                  onClick={() => setShowEditor(true)}
                  className="bg-blue-600 hover:bg-blue-700 px-3 py-1 text-sm rounded font-semibold transition-colors flex items-center gap-1"
                >
                  <Plus size={14} /> New Version
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
              {!selectedTask ? (
                <div className="text-center text-slate-500 py-8">Select a task to view its versions.</div>
              ) : versionsLoading ? (
                <div className="text-center text-slate-500 py-8">Loading versions...</div>
              ) : versions?.length === 0 ? (
                <div className="text-center text-slate-500 py-8">No versions found.</div>
              ) : (
                <div className="space-y-4">
                  {versions?.map((ver: any, idx: number) => (
                    <div key={ver.id} className="relative pl-6 pb-4 border-l-2 border-slate-700 last:border-0 last:pb-0">
                      <div className={`absolute -left-[9px] top-0 w-4 h-4 rounded-full border-2 ${
                        idx === 0 ? 'bg-blue-500 border-slate-900' : 'bg-slate-700 border-slate-900'
                      }`} />
                      
                      <div className="bg-slate-900 border border-slate-700 rounded-lg p-3">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-bold text-slate-200">Version {ver.versionNumber}</h4>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                            idx === 0 ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-500/20 text-slate-400'
                          }`}>
                            {idx === 0 ? 'ACTIVE' : 'DEPRECATED'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mb-3">
                          <div><span className="font-semibold text-slate-300">Queue:</span> {ver.queueKey}</div>
                          <div><span className="font-semibold text-slate-300">Timeout:</span> {ver.timeoutSeconds}s</div>
                          <div><span className="font-semibold text-slate-300">Created By:</span> {ver.createdBy}</div>
                          <div><span className="font-semibold text-slate-300">Created At:</span> {new Date(ver.createdAt).toLocaleString()}</div>
                        </div>
                        <div className="flex gap-2">
                          <button className="flex-1 bg-slate-800 hover:bg-slate-700 py-1.5 rounded text-xs font-semibold border border-slate-600 transition-colors flex items-center justify-center gap-1">
                            <Eye size={14} /> View Details
                          </button>
                          {idx === 0 && (
                            <button className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 py-1.5 rounded text-xs font-semibold border border-emerald-500/30 transition-colors flex items-center justify-center gap-1">
                              <Play size={14} /> Trigger Run
                            </button>
                          )}
                          {idx !== 0 && (
                            <button className="flex-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 py-1.5 rounded text-xs font-semibold border border-amber-500/30 transition-colors">
                              Rollback to v{ver.versionNumber}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {showEditor && selectedTask && (
        <TaskVersionEditor 
          taskId={selectedTask} 
          onClose={() => setShowEditor(false)} 
        />
      )}
    </RequireRole>
  );
}
