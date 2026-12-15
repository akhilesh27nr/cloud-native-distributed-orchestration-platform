import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getWorkers, fetchWorkerUtilization } from '../../api/workers';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { Server, Activity, CheckCircle, XCircle, AlertTriangle, Cpu, HardDrive, Hash, ChevronDown, ChevronUp, AlertOctagon } from 'lucide-react';

export function WorkerFleetPage() {
  const { data: workersPage, isLoading: isWorkersLoading, error: workersError } = useQuery({
    queryKey: ['workers-fleet'],
    queryFn: () => getWorkers(),
    refetchInterval: 10000, // Poll every 10s as per plan
  });

  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);

  if (isWorkersLoading) {
    return (
      <div className="p-6 h-full text-slate-300">
        <h1 className="text-2xl font-bold mb-6 text-slate-100 flex items-center gap-3">
          <Server className="text-cyan-400" /> Worker Fleet Command Center
        </h1>
        <div className="animate-pulse space-y-4">
          <div className="h-20 bg-slate-800 rounded-lg w-full"></div>
          <div className="h-64 bg-slate-800 rounded-lg w-full"></div>
        </div>
      </div>
    );
  }

  if (workersError) {
    return (
      <div className="p-6 h-full text-slate-300">
        <div className="bg-red-500/10 p-4 rounded-lg border border-red-500/20">
          <h3 className="text-red-400 font-bold flex items-center gap-2">
            <AlertOctagon size={20} /> Worker Fleet Unavailable
          </h3>
          <p className="text-sm text-red-300 mt-1">Unable to fetch worker instances from backend.</p>
        </div>
      </div>
    );
  }

  const workers = workersPage?.items || [];
  const totalWorkers = workersPage?.totalItems || 0;
  const onlineCount = workers.filter(w => w.status === 'ONLINE' || w.status === 'ACTIVE' || w.status === 'IDLE' || w.status === 'FULL').length;
  const offlineCount = workers.filter(w => w.status === 'OFFLINE').length;
  const drainingCount = workers.filter(w => w.status === 'DRAINING').length;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ONLINE':
      case 'ACTIVE':
      case 'IDLE':
        return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
      case 'FULL':
        return 'text-orange-400 bg-orange-400/10 border-orange-400/20';
      case 'DRAINING':
        return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
      case 'OFFLINE':
        return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
      default:
        return 'text-red-400 bg-red-400/10 border-red-400/20';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ONLINE':
      case 'ACTIVE':
      case 'IDLE':
        return <CheckCircle size={14} className="text-emerald-400" />;
      case 'FULL':
        return <AlertTriangle size={14} className="text-orange-400" />;
      case 'DRAINING':
        return <Activity size={14} className="text-yellow-400" />;
      case 'OFFLINE':
        return <XCircle size={14} className="text-slate-400" />;
      default:
        return <AlertOctagon size={14} className="text-red-400" />;
    }
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-6 overflow-y-auto custom-scrollbar">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-3 mb-2 text-slate-100">
          <Server className="text-cyan-400" /> Worker Fleet Command Center
        </h1>
        <p className="text-slate-400 text-sm">Real-time worker telemetry, fleet capacity, and authoritative assignment mapping.</p>
      </div>

      {/* Fleet Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg">
          <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-2">Total Fleet</div>
          <div className="text-3xl font-black text-slate-100">{totalWorkers}</div>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 shadow-lg">
          <div className="text-xs text-emerald-500 uppercase font-bold tracking-wider mb-2">Online / Active</div>
          <div className="text-3xl font-black text-emerald-400">{onlineCount}</div>
        </div>
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 shadow-lg">
          <div className="text-xs text-yellow-500 uppercase font-bold tracking-wider mb-2">Draining</div>
          <div className="text-3xl font-black text-yellow-400">{drainingCount}</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 shadow-lg">
          <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-2">Offline</div>
          <div className="text-3xl font-black text-slate-400">{offlineCount}</div>
        </div>
      </div>

      {/* Worker List */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Cpu size={18} className="text-indigo-400" /> Active Workers
          </h2>
        </div>

        {workers.length === 0 ? (
          <div className="p-8 text-center text-slate-500 italic">
            No workers currently registered in the platform.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-400 uppercase bg-slate-900/80 border-b border-slate-700">
                <tr>
                  <th className="px-6 py-3 font-bold">Instance Details</th>
                  <th className="px-6 py-3 font-bold">Status</th>
                  <th className="px-6 py-3 font-bold">Heartbeat</th>
                  <th className="px-6 py-3 font-bold text-right">Concurrency Load</th>
                  <th className="px-6 py-3 font-bold text-right">Capacity Available</th>
                  <th className="px-6 py-3 font-bold text-center">Utilization Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {workers.map((worker: any) => {
                  const heartbeatDate = worker.lastHeartbeatAt ? new Date(worker.lastHeartbeatAt) : null;
                  const isExpanded = expandedWorkerId === worker.id;

                  return (
                    <React.Fragment key={worker.id}>
                      <tr className="hover:bg-slate-700/30 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-mono font-bold text-slate-200">{worker.instanceName}</div>
                          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                            <HardDrive size={10} /> {worker.hostName} | <Hash size={10} /> {worker.workerKey}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded border ${getStatusColor(worker.status)}`}>
                            {getStatusIcon(worker.status)}
                            {worker.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {heartbeatDate ? (
                            <span className="text-slate-300">
                              {safeFormatDistanceToNow(heartbeatDate, 'Never')}
                            </span>
                          ) : (
                            <span className="text-slate-500 italic">Never</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-mono font-bold text-cyan-400">{worker.activeExecutionCount}</span>
                          <span className="text-slate-500 font-mono text-xs ml-1">/ {worker.maxConcurrency}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-mono font-bold text-emerald-400">
                            {Math.max(0, worker.maxConcurrency - worker.activeExecutionCount)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => setExpandedWorkerId(isExpanded ? null : worker.id)}
                            className="text-indigo-400 hover:text-indigo-300 font-bold text-xs inline-flex items-center gap-1 bg-indigo-500/10 px-3 py-1.5 rounded border border-indigo-500/20 transition-colors"
                          >
                            {isExpanded ? 'Hide Details' : 'View Capacity'}
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="p-0 border-b border-slate-700">
                            <WorkerExpandedDetails workerId={worker.id} worker={worker} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function WorkerExpandedDetails({ workerId, worker }: { workerId: string, worker: any }) {
  const { data: utilizationHistory, isLoading } = useQuery({
    queryKey: ['worker-utilization', workerId],
    queryFn: () => fetchWorkerUtilization(workerId),
    refetchInterval: 10000
  });

  return (
    <div className="bg-slate-900/80 p-6 shadow-inner border-l-4 border-indigo-500">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Worker Metadata & Capabilities */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h3 className="text-sm font-bold text-slate-200 mb-3 border-b border-slate-700 pb-2 flex items-center gap-2">
            <Activity size={16} className="text-cyan-400" /> Worker Metadata & Capabilities
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between bg-slate-900/60 p-2 rounded">
              <span className="text-slate-400">Worker Key</span>
              <span className="font-mono text-slate-200">{worker.workerKey || '-'}</span>
            </div>
            <div className="flex justify-between bg-slate-900/60 p-2 rounded">
              <span className="text-slate-400">Host</span>
              <span className="font-mono text-slate-200">{worker.hostName || '-'}</span>
            </div>
            <div className="flex justify-between bg-slate-900/60 p-2 rounded">
              <span className="text-slate-400">Version</span>
              <span className="font-mono text-slate-200">{worker.workerVersion || '1.0.0'}</span>
            </div>
            {worker.capabilities && (
              <div className="bg-slate-900/60 p-2 rounded">
                <div className="text-slate-400 mb-1.5">Capabilities</div>
                <div className="flex flex-wrap gap-1.5">
                  {(() => {
                    try {
                      const caps = typeof worker.capabilities === 'string' ? JSON.parse(worker.capabilities) : worker.capabilities;
                      return Object.entries(caps).map(([k, v]) => (
                        <span key={k} className="font-mono text-[10px] bg-slate-800 border border-slate-700 px-2 py-0.5 rounded text-cyan-300">
                          {k}: {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </span>
                      ));
                    } catch {
                      return <span className="text-slate-500">N/A</span>;
                    }
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Worker Utilization */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h3 className="text-sm font-bold text-slate-200 mb-3 border-b border-slate-700 pb-2 flex items-center gap-2">
            <Cpu size={16} className="text-cyan-400" /> Authoritative Worker Utilization
          </h3>
          
          {isLoading ? (
            <div className="text-sm text-slate-500 animate-pulse p-4">Loading utilization history...</div>
          ) : utilizationHistory && utilizationHistory.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-900 border border-slate-700 rounded p-3 text-center">
                  <div className="text-xs text-slate-500 font-bold mb-1">Max Concurrency</div>
                  <div className="text-lg font-mono font-bold text-slate-200">{utilizationHistory[0].maxConcurrency}</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded p-3 text-center">
                  <div className="text-xs text-slate-500 font-bold mb-1">Active Executions</div>
                  <div className="text-lg font-mono font-bold text-cyan-400">{utilizationHistory[0].activeExecutionCount}</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded p-3 text-center">
                  <div className="text-xs text-slate-500 font-bold mb-1">Available Capacity</div>
                  <div className="text-lg font-mono font-bold text-emerald-400">{utilizationHistory[0].availableCapacity}</div>
                </div>
              </div>
              
              <div className="text-xs text-slate-500 mt-4">
                Latest record from: {new Date(utilizationHistory[0].recordedAt).toLocaleString()}
              </div>
            </div>
          ) : (
            <div className="text-slate-500 text-sm italic p-4 bg-slate-900/50 rounded text-center">
              No authoritative utilization history available for this worker.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
