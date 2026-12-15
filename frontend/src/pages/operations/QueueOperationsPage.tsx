import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { Trash2, RefreshCw, Activity, Layers, Network, AlertOctagon } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function QueueOperationsPage() {
  const queryClient = useQueryClient();
  useGlobalEventsContext(); // Subscribes to SSE

  const { data: queues, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['rabbitmq-queues'],
    queryFn: async ({ signal }) => {
      // Fetch authoritative RabbitMQ metrics via control-plane proxy
      const response = await apiClient.get('/v1/rabbitmq/queues', { signal });
      return response.data;
    }
  });

  const purgeMutation = useMutation({
    mutationFn: async ({ vhost, name }: { vhost: string, name: string }) => {
      await apiClient.delete(`/v1/rabbitmq/queues/${encodeURIComponent(vhost)}/${encodeURIComponent(name)}/contents`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rabbitmq-queues'] });
    }
  });

  const totalMessages = queues?.reduce((acc: number, q: any) => acc + (q.messages || 0), 0) || 0;
  const activeConsumers = queues?.reduce((acc: number, q: any) => acc + (q.consumers || 0), 0) || 0;

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-6 overflow-y-auto custom-scrollbar">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 mb-2 text-slate-100">
            <Layers className="text-cyan-400" /> Queue Operations Center
          </h1>
          <p className="text-slate-400 text-sm">Authoritative queue metrics from the RabbitMQ broker API.</p>
        </div>
        <button 
          onClick={() => refetch()}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors"
        >
          <RefreshCw size={16} /> Refresh Metrics
        </button>
      </div>

      {isLoading && (
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-slate-800 rounded-lg w-full"></div>
          <div className="h-64 bg-slate-800 rounded-lg w-full"></div>
        </div>
      )}

      {isError && (
         <div className="bg-red-500/10 p-4 rounded-lg border border-red-500/20 text-red-400 font-bold flex items-center gap-2">
           <AlertOctagon size={20} /> Failed to load queues: {(error as any)?.message}
         </div>
      )}

      {!isLoading && !isError && (
        <>
          {/* Pressure Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg text-center">
              <div className="text-3xl font-black text-cyan-400">{queues?.length || 0}</div>
              <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mt-2">Total Queues</div>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-t from-orange-500/10 to-transparent pointer-events-none" />
              <div className="text-3xl font-black text-orange-400 relative z-10">{totalMessages}</div>
              <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mt-2 relative z-10">Messages in Flight</div>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/10 to-transparent pointer-events-none" />
              <div className="text-3xl font-black text-emerald-400 relative z-10">{activeConsumers}</div>
              <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mt-2 relative z-10">Active Consumers</div>
            </div>
          </div>

          {/* Queue to Worker Correlation Disclaimer */}
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 shadow-inner flex flex-col md:flex-row items-center gap-4">
             <div className="bg-slate-800 p-3 rounded-full border border-slate-700 text-indigo-400">
               <Network size={24} />
             </div>
             <div>
               <h3 className="font-bold text-slate-200 text-sm">Queue → Worker Correlation</h3>
               <p className="text-xs text-slate-400 mt-1">
                 Explicit mapping of queues to specific consumer workers is <span className="font-bold text-rose-400">Unavailable</span>. 
                 The RabbitMQ Management API does not return worker identifiers for consumers, and the Platform API does not provide a specialized endpoint for this mapping. 
               </p>
             </div>
          </div>

          {/* Queue Metrics Table */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-400 uppercase bg-slate-900/80 border-b border-slate-700">
                  <tr>
                    <th className="px-6 py-3 font-bold">Queue Name</th>
                    <th className="px-6 py-3 font-bold">State</th>
                    <th className="px-6 py-3 font-bold text-right">Total Msgs</th>
                    <th className="px-6 py-3 font-bold text-right">Ready</th>
                    <th className="px-6 py-3 font-bold text-right">Unacked</th>
                    <th className="px-6 py-3 font-bold text-right">Consumers</th>
                    <th className="px-6 py-3 font-bold text-right">Msg Rate</th>
                    <th className="px-6 py-3 font-bold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {queues?.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-8 text-center text-slate-500 italic">No queues found</td>
                    </tr>
                  ) : (
                    queues?.map((q: any) => {
                      const isRunning = q.state === 'running';
                      return (
                        <tr key={q.name} className="hover:bg-slate-700/30 transition-colors">
                          <td className="px-6 py-4 font-mono font-bold text-slate-200">
                            {q.name}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${isRunning ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-slate-500/10 text-slate-400 border-slate-500/20'}`}>
                              {q.state}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right font-mono font-bold text-orange-400">
                            {q.messages || 0}
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-slate-300">
                            {q.messages_ready || 0}
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-rose-400">
                            {q.messages_unacknowledged || 0}
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-emerald-400">
                            {q.consumers || 0}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1 font-mono text-cyan-400">
                              <Activity size={12} />
                              {q.messages_details?.rate ? `${q.messages_details.rate.toFixed(1)}/s` : '0.0/s'}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button 
                              disabled={purgeMutation.isPending || (q.messages || 0) === 0}
                              onClick={() => purgeMutation.mutate({ vhost: q.vhost, name: q.name })}
                              className="inline-flex items-center gap-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 rounded text-xs font-bold transition-colors"
                            >
                              <Trash2 size={14} /> Purge
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
