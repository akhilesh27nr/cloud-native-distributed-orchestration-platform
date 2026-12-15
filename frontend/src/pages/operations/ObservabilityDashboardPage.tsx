import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { 
  useHealthScore, 
  useHighAvailabilityStatus, 
  useQueueMetrics,
  useApiMetrics,
  useInfrastructureHealth,
  useDatabaseAnalytics,
  useSlaAnalytics,
  useDependencyMap,
  useWorkerList,
} from '../../api/hooks/useObservability';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { 
  ServerCrash, Activity, Database, Server, Settings, AlertTriangle, 
  CheckCircle, XCircle, Clock, Zap, Target, Network, TrendingDown,
  Cpu, HardDrive, List
} from 'lucide-react';

export function ObservabilityDashboardPage() {
  const queryClient = useQueryClient();
  const { categorizedEvents, recentEvents } = useGlobalEventsContext();

  // 1. Production Health & Infrastructure
  const { data: infraHealth, isLoading: infraLoading } = useInfrastructureHealth();
  const { data: healthScore } = useHealthScore();
  
  // 2. Service Matrix
  const { data: haStatus } = useHighAvailabilityStatus();
  
  // 3. API Latency & Error Intelligence
  const { data: apiMetrics, isLoading: apiLoading } = useApiMetrics();
  
  // 4. Resource Utilization (Database)
  const { data: dbStats, isLoading: dbLoading } = useDatabaseAnalytics();
  
  // 5. Queues
  const { data: queues, isLoading: queuesLoading } = useQueueMetrics();
  
  // 6. SLO/SLA
  const { data: slaData, isLoading: slaLoading } = useSlaAnalytics();
  
  // 7. Dependencies & Workers
  const { data: dependencies, error: depError, isLoading: depLoading } = useDependencyMap();
  const { data: workersList } = useWorkerList();
  const onlineWorkersCount = (workersList?.items || []).filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status)).length;

  // Real-time integration (invalidate specific queries on specific events)
  useEffect(() => {
    if (!recentEvents || recentEvents.length === 0) return;
    const latestEvent = recentEvents[0];
    
    // Selectively invalidate based on event types (deduplicated by react-query's mechanisms)
    if (latestEvent.eventType === 'SERVICE_HEALTH_CHANGED' || latestEvent.eventType === 'WORKER_REGISTERED') {
      queryClient.invalidateQueries({ queryKey: ['observability-infrastructure-health'] });
      queryClient.invalidateQueries({ queryKey: ['system-ha'] });
    }
    if (latestEvent.eventType === 'WORKFLOW_EXECUTION_COMPLETED' || latestEvent.eventType === 'TASK_EXECUTION_COMPLETED') {
      queryClient.invalidateQueries({ queryKey: ['observability-sla'] });
    }
    // High-frequency metrics like API and Queues just use standard refetchInterval (10-15s) 
    // to avoid excessive re-renders, unless explicitly instructed by a backend event.
  }, [categorizedEvents, queryClient]);

  // Aggregate API Errors for Error Intelligence
  const getAggregatedErrorStats = () => {
    if (!apiMetrics) return { totalReqs: 0, totalErrors: 0, errorRate: 0 };
    let reqs = 0, errs = 0;
    Object.values(apiMetrics).forEach((m: any) => {
      reqs += m.totalRequests || 0;
      errs += m.errorRequests || 0;
    });
    return { totalReqs: reqs, totalErrors: errs, errorRate: reqs > 0 ? (errs / reqs) * 100 : 0 };
  };

  const errorStats = getAggregatedErrorStats();

  const getStatusIcon = (status: string) => {
    if (['UP', 'HEALTHY', 'ONLINE', 'IDLE', 'ACTIVE', 'BUSY'].includes(status)) return <CheckCircle size={16} className="text-green-500" />;
    if (status === 'DEGRADED') return <AlertTriangle size={16} className="text-yellow-500" />;
    return <XCircle size={16} className="text-red-500" />;
  };

  const getStatusColor = (status: string) => {
    if (['UP', 'HEALTHY', 'ONLINE', 'IDLE', 'ACTIVE', 'BUSY'].includes(status)) return 'text-green-400 bg-green-500/10 border-green-500/20';
    if (status === 'DEGRADED') return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
    return 'text-red-400 bg-red-500/10 border-red-500/20';
  };

  return (
    <div className="p-6 h-[calc(100vh-4rem)] flex flex-col gap-6 overflow-y-auto custom-scrollbar text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-3">
            <Activity className="text-cyan-400" />
            PRODUCTION OBSERVABILITY
          </h1>
          <p className="text-slate-400 mt-1">Real-time health, performance, SLAs, and infrastructure intelligence</p>
        </div>
        <div className="flex gap-4">
          <div className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-sm font-mono flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            System Health: {healthScore?.status || 'UNKNOWN'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Production Health Overview */}
        <div className="col-span-1 md:col-span-2 lg:col-span-4 bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h2 className="text-sm font-bold text-slate-300 font-mono mb-4 flex items-center gap-2 uppercase">
            <Server size={16} /> Production Health Matrix
          </h2>
          {infraLoading ? (
             <div className="animate-pulse h-16 bg-slate-700/50 rounded"></div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg flex flex-col justify-between">
                <span className="text-xs text-slate-500 font-mono">CONTROL PLANE</span>
                <div className="flex justify-between items-center mt-2">
                  <span className="font-semibold text-sm">{infraHealth?.['control-plane']?.status || 'UNKNOWN'}</span>
                  {getStatusIcon(infraHealth?.['control-plane']?.status)}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg flex flex-col justify-between">
                <span className="text-xs text-slate-500 font-mono">POSTGRESQL</span>
                <div className="flex justify-between items-center mt-2">
                  <span className="font-semibold text-sm">{infraHealth?.postgresql?.status || 'UNKNOWN'}</span>
                  {getStatusIcon(infraHealth?.postgresql?.status)}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg flex flex-col justify-between">
                <span className="text-xs text-slate-500 font-mono">WORKER FLEET</span>
                <div className="flex justify-between items-center mt-2">
                  <span className="font-semibold text-sm">{onlineWorkersCount > 0 ? 'UP' : (infraHealth?.workers?.status || 'UNKNOWN')}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">({onlineWorkersCount || infraHealth?.workers?.online || 0} online)</span>
                    {getStatusIcon(onlineWorkersCount > 0 ? 'UP' : infraHealth?.workers?.status)}
                  </div>
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg flex flex-col justify-between">
                <span className="text-xs text-slate-500 font-mono">REDIS CACHE</span>
                <div className="flex justify-between items-center mt-2">
                  <span className="font-semibold text-sm">{infraHealth?.redis?.status || 'UNKNOWN'}</span>
                  {getStatusIcon(infraHealth?.redis?.status)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* API Latency / Request Intelligence */}
        <div className="col-span-1 lg:col-span-2 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80 flex justify-between items-center">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <Zap size={16} /> API Performance & Latency
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
            {apiLoading ? (
               <div className="text-center text-slate-500 text-sm mt-4">Loading metrics...</div>
            ) : !apiMetrics || Object.keys(apiMetrics).length === 0 ? (
               <div className="text-center text-slate-500 text-sm mt-4">API Metrics Unavailable.</div>
            ) : (
               <div className="space-y-3">
                 {Object.entries(apiMetrics).slice(0, 5).map(([route, m]: [string, any]) => (
                   <div key={route} className="bg-slate-900 p-3 rounded border border-slate-700 flex justify-between items-center">
                     <div className="flex-1">
                       <div className="text-xs font-mono text-cyan-400 truncate max-w-[200px]" title={route}>{route}</div>
                       <div className="text-[10px] text-slate-500 mt-1">Reqs: {m.totalRequests} | Active: {m.activeRequests}</div>
                     </div>
                     <div className="text-right flex gap-4">
                       <div>
                         <div className="text-[10px] text-slate-500">AVG LATENCY</div>
                         <div className={`text-sm font-mono ${m.avgLatency > 500 ? 'text-rose-400' : 'text-emerald-400'}`}>{m.avgLatency.toFixed(1)}ms</div>
                       </div>
                       <div>
                         <div className="text-[10px] text-slate-500">MAX LATENCY</div>
                         <div className={`text-sm font-mono ${m.maxLatency > 1000 ? 'text-rose-400' : 'text-slate-300'}`}>{m.maxLatency}ms</div>
                       </div>
                     </div>
                   </div>
                 ))}
               </div>
            )}
          </div>
        </div>

        {/* Error Rate / Error Intelligence */}
        <div className="col-span-1 lg:col-span-2 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <ServerCrash size={16} /> Error Intelligence
            </h2>
          </div>
          <div className="p-4 grid grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
              <span className="text-xs text-slate-500 font-mono mb-2">HTTP ERROR RATE</span>
              <span className={`text-3xl font-mono ${errorStats.errorRate > 5 ? 'text-rose-500' : 'text-emerald-400'}`}>
                {errorStats.errorRate.toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-500 mt-2">{errorStats.totalErrors} / {errorStats.totalReqs}</span>
            </div>
            <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
              <span className="text-xs text-slate-500 font-mono mb-2">WORKFLOW FAILURES</span>
              <span className={`text-3xl font-mono ${slaData?.workflowViolations?.length > 0 ? 'text-rose-500' : 'text-emerald-400'}`}>
                {slaData?.workflowViolations?.length || 0}
              </span>
              <span className="text-[10px] text-slate-500 mt-2">SLA Violations (24h)</span>
            </div>
          </div>
        </div>

        {/* Resource Utilization */}
        <div className="col-span-1 lg:col-span-2 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80 flex justify-between items-center">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <Database size={16} /> Resource Utilization (DB)
            </h2>
          </div>
          <div className="flex-1 p-4">
            {dbLoading ? (
              <div className="text-center text-slate-500 text-sm">Loading resources...</div>
            ) : dbStats?.error ? (
              <div className="text-center text-rose-500 text-sm">Unavailable: {dbStats.error}</div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-slate-700 p-3 rounded">
                  <div className="text-xs text-slate-500">ACTIVE CONNECTIONS</div>
                  <div className="text-lg font-mono text-slate-200 mt-1">{dbStats?.activeConnections || 0}</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 p-3 rounded">
                  <div className="text-xs text-slate-500">DB SIZE</div>
                  <div className="text-lg font-mono text-slate-200 mt-1">{dbStats?.databaseSize || '0 MB'}</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 p-3 rounded col-span-2 flex justify-between">
                  <div>
                    <div className="text-xs text-slate-500">COMMITS</div>
                    <div className="text-sm font-mono text-emerald-400 mt-1">{dbStats?.transactions?.xact_commit || 0}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">ROLLBACKS</div>
                    <div className="text-sm font-mono text-rose-400 mt-1">{dbStats?.transactions?.xact_rollback || 0}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">SLOW QUERIES</div>
                    <div className="text-sm font-mono text-yellow-400 mt-1">{dbStats?.slowQueries?.length || 0}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SLO / SLA Visibility */}
        <div className="col-span-1 lg:col-span-2 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <Target size={16} /> SLO / SLA Visibility
            </h2>
          </div>
          <div className="flex-1 p-4">
            {slaLoading ? (
              <div className="text-center text-slate-500 text-sm">Loading SLOs...</div>
            ) : !slaData ? (
              <div className="text-center text-slate-500 text-sm italic">SLO data unavailable.</div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center bg-slate-900 p-3 rounded border border-slate-700">
                  <div>
                    <div className="text-sm text-slate-300 font-semibold">Workflow Latency (7d)</div>
                    <div className="text-xs text-slate-500 mt-1">Compliance Targets</div>
                  </div>
                  <div className="flex gap-4 text-right">
                    <div>
                      <div className="text-[10px] text-slate-500">P50</div>
                      <div className="text-sm font-mono text-emerald-400">{Number(slaData.p50 || 0).toFixed(2)}s</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">P90</div>
                      <div className="text-sm font-mono text-yellow-400">{Number(slaData.p90 || 0).toFixed(2)}s</div>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-mono mb-2">SLOWEST TASK DEFINITIONS</div>
                  <div className="space-y-2">
                    {slaData.slowestNodes?.slice(0,3).map((node: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center text-xs bg-slate-900/50 p-2 rounded">
                        <span className="text-cyan-400 font-mono">{node.task_definition_id}</span>
                        <span className="text-slate-300 font-mono">{Number(node.avg_duration).toFixed(2)}s avg</span>
                      </div>
                    ))}
                    {(!slaData.slowestNodes || slaData.slowestNodes.length === 0) && (
                      <div className="text-xs text-slate-500">No data available</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Queues */}
        <div className="col-span-1 lg:col-span-4 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <List size={16} /> Queue / Broker Health
            </h2>
          </div>
          <div className="p-0 overflow-x-auto">
            {queuesLoading ? (
               <div className="p-4 text-center text-slate-500 text-sm">Loading Queues...</div>
            ) : !queues || queues.length === 0 ? (
               <div className="p-4 text-center text-slate-500 text-sm italic">Queue data unavailable or empty.</div>
            ) : (
              <table className="w-full text-sm text-left text-slate-300">
                <thead className="text-xs text-slate-500 uppercase bg-slate-900/50 border-b border-slate-700">
                  <tr>
                    <th className="px-4 py-2">Queue Name</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Depth</th>
                    <th className="px-4 py-2 text-right">Unacked</th>
                    <th className="px-4 py-2 text-right">Consumers</th>
                    <th className="px-4 py-2 text-right">Pub Rate/s</th>
                    <th className="px-4 py-2 text-right">Del Rate/s</th>
                  </tr>
                </thead>
                <tbody>
                  {queues.map((q: any) => (
                    <tr key={q.queueName} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                      <td className="px-4 py-2 font-mono text-cyan-400">{q.queueName}</td>
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 text-[10px] rounded border ${getStatusColor(q.queueStatus === 'running' ? 'HEALTHY' : 'UNKNOWN')}`}>
                          {q.queueStatus?.toUpperCase() || 'UNKNOWN'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right font-mono">{q.readyMessageCount || 0}</td>
                      <td className="px-4 py-2 text-right font-mono text-yellow-400">{q.unacknowledgedCount || 0}</td>
                      <td className="px-4 py-2 text-right font-mono">{q.consumerCount || 0}</td>
                      <td className="px-4 py-2 text-right font-mono text-slate-400">{Number(q.publishRate || 0).toFixed(1)}</td>
                      <td className="px-4 py-2 text-right font-mono text-slate-400">{Number(q.deliveryRate || 0).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Dependency Map */}
        <div className="col-span-1 lg:col-span-4 bg-slate-800 border border-slate-700 rounded-lg flex flex-col overflow-hidden min-h-[150px]">
          <div className="p-3 border-b border-slate-700 bg-slate-800/80">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2 uppercase">
              <Network size={16} /> Dependency Health Map
            </h2>
          </div>
          <div className="flex-1 flex items-center justify-center p-6">
            {depLoading ? (
              <div className="text-slate-500 animate-pulse text-sm">Checking dependency endpoints...</div>
            ) : depError || !dependencies ? (
              <div className="flex flex-col items-center text-center">
                <Network size={32} className="text-slate-600 mb-2 opacity-50" />
                <span className="text-slate-400 font-medium">Unavailable</span>
                <span className="text-xs text-slate-500 mt-1 max-w-md">
                  Dependency graph unavailable because service dependency metadata endpoint `/v1/observability/dependencies` is not exposed in the backend contract.
                </span>
              </div>
            ) : (
              <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3">
                {dependencies.nodes?.map((node: any) => (
                  <div key={node.id} className="bg-slate-900 border border-slate-700 rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-200">{node.label}</div>
                      <div className="text-[10px] font-mono text-slate-500 uppercase">{node.type}</div>
                    </div>
                    {getStatusIcon(node.status)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
