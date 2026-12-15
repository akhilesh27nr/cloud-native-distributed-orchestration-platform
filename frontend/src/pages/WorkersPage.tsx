import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { drainWorker, activateWorker } from '../api/workers';
import { useWorkers } from '../api/hooks/useWorkers';
import { useSearchParams } from 'react-router-dom';
import { useGlobalEventsContext } from '../app/providers/GlobalEventsProvider';
import { Server, Activity, PauseCircle, PlayCircle, Clock, Cpu, MemoryStick } from 'lucide-react';
import { useAppStore } from '../hooks/useAppStore';
import { useNotificationStore } from '../hooks/useNotificationStore';
import { PageContainer } from '../components/layout/PageContainer';

export function WorkersPage() {
  const queryClient = useQueryClient();
  const { addNotification } = useNotificationStore();
  
  useGlobalEventsContext(); // Reacts to WORKER_STATUS_UPDATED or WORKER_HEARTBEAT

  const { namespaceId } = useAppStore();

  const [searchParams] = useSearchParams();
  const statusFilter = searchParams.get('status') || '';

  const { data: workers, isLoading, isError } = useWorkers({
    namespaceId,
    status: statusFilter || undefined,
  });

  const drainMutation = useMutation({
    mutationFn: (id: string) => drainWorker(id),
    onSuccess: () => {
      addNotification({ type: 'success', message: 'Worker drained successfully.' });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
    },
    onError: (err: any) => {
      // Global interceptor handles errors natively
    }
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => activateWorker(id),
    onSuccess: () => {
      addNotification({ type: 'success', message: 'Worker activated successfully.' });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
    },
    onError: (err: any) => {
      // Global interceptor handles errors natively
    }
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'ONLINE':
      case 'ACTIVE':
      case 'IDLE':
      case 'BUSY':
        return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'DRAINING': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      case 'OFFLINE': return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
      default: return 'text-slate-400 border-slate-500/30 bg-slate-500/10';
    }
  };

  if (isLoading) return <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Scanning worker fleet...</div>;
  if (isError) return <div className="p-8 text-red-400 font-mono text-center border border-red-500/30 bg-red-500/10 rounded m-4">FAILED TO LOAD WORKER FLEET</div>;

  const activeWorkers = workers?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status)).length || 0;
  const totalCapacity = workers?.items?.reduce((acc: number, w: any) => acc + (w.maxConcurrency || 0), 0) || 0;
  const utilizedCapacity = workers?.items?.reduce((acc: number, w: any) => acc + (w.activeExecutionCount || 0), 0) || 0;

  return (
    <PageContainer>
      <div className="flex flex-col gap-4 text-slate-200 relative">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Server size={28} className="text-cyan-400 animate-pulse" />
          <h1 className="text-xl font-bold text-cyan-400 tracking-wide font-mono">WORKER FLEET TELEMETRY</h1>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-2">
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-slate-100">{workers?.items?.length || 0}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Total Nodes</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-emerald-400">{activeWorkers}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Online</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-blue-400">{utilizedCapacity} / {totalCapacity}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Cluster Utilization</span>
        </div>
      </div>

      {workers?.items?.length === 0 && (
        <div className="bg-cyan-500/10 border border-cyan-500/30 p-4 rounded text-cyan-400 text-sm font-mono text-center">
          NO REGISTERED WORKER AGENTS DETECTED. START A WORKER AGENT PROCESS.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto custom-scrollbar pb-10">
        {workers?.items?.map((w: any) => {
          const utilization = Math.min(100, (w.activeExecutionCount / (w.maxConcurrency || 1)) * 100);
          return (
            <div key={w.id} className="bg-slate-900 border border-slate-700 rounded-lg shadow-lg flex flex-col overflow-hidden relative group transition-all hover:border-slate-500">
              <div className="p-4 border-b border-slate-800 flex justify-between items-start bg-slate-800/30">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-slate-200 font-bold">
                    <Server size={16} className="text-slate-400" />
                    {w.instanceName}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    {w.hostName} • {w.workerKey || 'worker'} {w.workerVersion ? `v${w.workerVersion}` : ''}
                  </div>
                </div>
                <div className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getStatusColor(w.status)}`}>
                  {w.status}
                </div>
              </div>

              <div className="p-4 flex flex-col gap-4 flex-1">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <Activity size={14} className="text-blue-400" /> Tasks
                  </div>
                  <span className="font-mono text-slate-200">{w.activeExecutionCount} / {w.maxConcurrency} Active</span>
                </div>
                
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${utilization}%` }}></div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Cpu size={14} className="text-fuchsia-400" />
                    <span className="font-mono text-slate-300">{utilization.toFixed(0)}% Load</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <MemoryStick size={14} className="text-emerald-400" />
                    <span className="font-mono text-slate-300">{Math.max(0, (w.maxConcurrency || 0) - (w.activeExecutionCount || 0))} Free Slots</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 mt-auto pt-4 border-t border-slate-800/50">
                  <Clock size={12} />
                  Heartbeat: <span className="font-mono text-slate-300">{new Date(w.lastHeartbeatAt).toLocaleTimeString()}</span>
                </div>

                {w.capabilities && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(() => {
                      try {
                        const caps = typeof w.capabilities === 'string' ? JSON.parse(w.capabilities) : w.capabilities;
                        return Object.entries(caps)
                          .filter(([k]) => k !== 'handlerVersions' && k !== 'availableCapacity')
                          .map(([k, v]) => (
                          <span key={k} className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 font-mono">
                            {k}: {String(v)}
                          </span>
                        ));
                      } catch (e) {
                        return null;
                      }
                    })()}
                  </div>
                )}
              </div>

              <div className="flex gap-1 p-2 bg-slate-900/80 border-t border-slate-800 opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-0 left-0 right-0">
                {['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status) ? (
                  <button 
                    onClick={() => drainMutation.mutate(w.id)}
                    disabled={drainMutation.isPending}
                    className="flex-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/30 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <PauseCircle size={14} /> Drain
                  </button>
                ) : (
                  <button 
                    onClick={() => activateMutation.mutate(w.id)}
                    disabled={activateMutation.isPending}
                    className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <PlayCircle size={14} /> Activate
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>



      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 4px;
        }
      `}</style>
      </div>
    </PageContainer>
  );
}
