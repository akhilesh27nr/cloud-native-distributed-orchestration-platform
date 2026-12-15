import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchScalingStatus, fetchLoadBalancingStatus } from '../../api/scalability';
import { LineChart, Zap, ArrowUpCircle, ArrowDownCircle, CheckCircle2, Clock, AlertTriangle, Layers, Server } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

export function CapacityPlanningPage() {
  const { data: scalingStatus, isLoading: isScalingLoading, isError: isScalingError } = useQuery({
    queryKey: ['scaling-status'],
    queryFn: fetchScalingStatus,
    refetchInterval: 15000,
  });

  const { data: lbStatus, isLoading: isLbLoading } = useQuery({
    queryKey: ['load-balancing-status'],
    queryFn: fetchLoadBalancingStatus,
    refetchInterval: 15000,
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SUPER_ADMIN', 'OPERATOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200 p-6 overflow-y-auto custom-scrollbar">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 mb-2 text-slate-100">
            <LineChart className="text-purple-400" size={28} />
            Capacity & Bottlenecks
          </h1>
          <p className="text-slate-400 text-sm">Authoritative cluster capacity, backlog depth, and load distribution analysis.</p>
        </div>

        {(isScalingLoading || isLbLoading) ? (
          <div className="animate-pulse space-y-4">
             <div className="h-32 bg-slate-800 rounded-lg w-full"></div>
             <div className="h-64 bg-slate-800 rounded-lg w-full"></div>
          </div>
        ) : isScalingError ? (
          <div className="bg-red-500/10 p-4 rounded-lg border border-red-500/20 text-red-400 font-bold flex items-center gap-2">
            <AlertTriangle size={20} /> Failed to load capacity metrics.
          </div>
        ) : (
          <>
            {/* Cluster Status Overview */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between mb-2">
                   <h3 className="text-slate-400 font-bold text-xs uppercase tracking-wider">Online Workers</h3>
                   <Server size={16} className="text-cyan-400" />
                </div>
                <div className="text-3xl font-black text-slate-100">{scalingStatus?.onlineWorkers || 0}</div>
                <div className="text-xs text-slate-500 mt-1">Total: {scalingStatus?.totalWorkers || 0}</div>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between mb-2">
                   <h3 className="text-slate-400 font-bold text-xs uppercase tracking-wider">Cluster Utilization</h3>
                   <LineChart size={16} className="text-indigo-400" />
                </div>
                <div className="text-3xl font-black text-slate-100">{scalingStatus?.utilizationPercent || 0}%</div>
                <div className="text-xs text-slate-500 mt-1">Active Tasks: {scalingStatus?.runningTasks || 0}</div>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-t from-orange-500/5 to-transparent pointer-events-none" />
                <div className="flex items-center justify-between mb-2 relative z-10">
                   <h3 className="text-slate-400 font-bold text-xs uppercase tracking-wider">Queue Backlog</h3>
                   <Layers size={16} className="text-orange-400" />
                </div>
                <div className="text-3xl font-black text-orange-400 relative z-10">{scalingStatus?.queueDepth || 0}</div>
                <div className="text-xs text-slate-500 mt-1 relative z-10">DB Queued: {scalingStatus?.queuedTasks || 0}</div>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between mb-2">
                   <h3 className="text-slate-400 font-bold text-xs uppercase tracking-wider">Avg Wait Time</h3>
                   <Clock size={16} className="text-rose-400" />
                </div>
                <div className="text-3xl font-black text-slate-100">{scalingStatus?.avgQueueWaitSeconds || 0}s</div>
                <div className="text-xs text-slate-500 mt-1">Oldest queued task</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Load Balancing Status */}
              <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg">
                <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <LineChart className="text-indigo-400" size={20} /> Load Balancing Status
                </h2>
                
                {lbStatus ? (
                  <div>
                    <div className="mb-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold uppercase rounded border ${lbStatus.status === 'BALANCED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-orange-500/10 text-orange-400 border-orange-500/20'}`}>
                        {lbStatus.status}
                      </span>
                    </div>
                    {lbStatus.workersLoad && lbStatus.workersLoad.length > 0 ? (
                      <div className="space-y-3">
                        {lbStatus.workersLoad.map((w: any, idx: number) => (
                          <div key={idx} className="bg-slate-900/50 p-3 rounded border border-slate-700">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-mono text-sm font-bold">{w.workerId.substring(0, 8)}...</span>
                              <span className="text-xs text-slate-400">{w.loadPercent}%</span>
                            </div>
                            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className={`h-1.5 rounded-full ${w.loadPercent > 80 ? 'bg-rose-500' : w.loadPercent > 50 ? 'bg-orange-400' : 'bg-emerald-400'}`} 
                                style={{ width: `${w.loadPercent}%` }}
                              ></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-slate-500 text-sm italic">No worker load data available.</div>
                    )}
                  </div>
                ) : (
                  <div className="text-slate-500 text-sm italic">Load balancing data unavailable.</div>
                )}
              </div>

              {/* Scaling Recommendation */}
              <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg">
                <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Zap className="text-amber-400" size={20} /> Authoritative Scaling Action
                </h2>
                
                {scalingStatus?.scalingRecommendation === 'SCALE_OUT' && (
                  <div className="flex items-center gap-4 bg-amber-500/10 border border-amber-500/30 p-4 rounded-lg text-amber-400 h-[100px]">
                    <ArrowUpCircle size={32} />
                    <div>
                      <h3 className="font-bold text-lg">Scale Out Recommended</h3>
                      <p className="text-sm opacity-90 text-amber-400/80">Queue depth has exceeded threshold. Cluster requires more capacity.</p>
                    </div>
                  </div>
                )}

                {scalingStatus?.scalingRecommendation === 'SCALE_IN' && (
                  <div className="flex items-center gap-4 bg-blue-500/10 border border-blue-500/30 p-4 rounded-lg text-blue-400 h-[100px]">
                    <ArrowDownCircle size={32} />
                    <div>
                      <h3 className="font-bold text-lg">Scale In Recommended</h3>
                      <p className="text-sm opacity-90 text-blue-400/80">Queue depth is low and multiple workers are idle. Safely scale down.</p>
                    </div>
                  </div>
                )}

                {(scalingStatus?.scalingRecommendation === 'NONE' || !scalingStatus?.scalingRecommendation) && (
                  <div className="flex items-center gap-4 bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-lg text-emerald-400 h-[100px]">
                    <CheckCircle2 size={32} />
                    <div>
                      <h3 className="font-bold text-lg">Capacity Optimal</h3>
                      <p className="text-sm opacity-90 text-emerald-400/80">Current worker count is handling the load efficiently.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </RequireRole>
  );
}
