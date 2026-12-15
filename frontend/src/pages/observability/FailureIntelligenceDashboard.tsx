import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchWorkflowAnalytics, fetchWorkerAnalytics } from '../../api/analytics';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { AlertTriangle, Server, Share2, Activity, ShieldAlert, ZapOff } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function FailureIntelligenceDashboard() {
  const { tenantId, namespaceId } = useAppStore();

  const { data: workflowAnalytics, isLoading: isWfLoading } = useQuery({
    queryKey: ['workflowAnalytics', namespaceId],
    queryFn: () => fetchWorkflowAnalytics(namespaceId || ''),
    enabled: !!namespaceId,
    refetchInterval: 30000,
  });

  const { data: workerAnalytics, isLoading: isWorkerLoading } = useQuery({
    queryKey: ['workerAnalytics', tenantId],
    queryFn: () => fetchWorkerAnalytics(),
    enabled: !!tenantId,
    refetchInterval: 30000,
  });

  const { data: failedExecutions } = useWorkflowExecutions({
    namespaceId,
    status: 'FAILED',
    size: 5,
  });

  const summary = workflowAnalytics?.statusSummary || {};
  const totalFailedWorkflows = (summary.FAILED || 0) + (summary.COMPENSATION_REQUIRED || 0);
  const activeWorkflows = summary.RUNNING || 0;

  const workersList = workerAnalytics || [];
  const totalFailedTasks = workersList.reduce((sum: number, w: any) => sum + (w.failed_tasks ?? w.failedTasks ?? 0), 0);
  const workersWithFailures = workersList.filter((w: any) => (w.failed_tasks ?? w.failedTasks ?? 0) > 0);

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <AlertTriangle className="text-rose-500" size={28} />
        <h1 className="text-2xl font-bold">Failure Intelligence</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <Share2 className="text-indigo-400" size={20} />
            <h2 className="text-lg font-bold">Workflow Intelligence</h2>
          </div>

          {isWfLoading ? (
            <div className="text-slate-500 text-sm">Analyzing workflows...</div>
          ) : (
            <div className="space-y-6 flex-1">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="text-slate-400 text-xs mb-1">Failed / Compensating</div>
                    <div className="text-3xl font-bold text-rose-500">{totalFailedWorkflows}</div>
                  </div>
                  <ShieldAlert className="text-rose-500/50" size={32} />
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="text-slate-400 text-xs mb-1">Running Workflows</div>
                    <div className="text-3xl font-bold text-amber-500">{activeWorkflows}</div>
                  </div>
                  <Activity className="text-amber-500/50" size={32} />
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg">
                <h3 className="text-sm font-bold text-slate-300 mb-3">Recent Failed Workflow Executions</h3>
                {!failedExecutions?.items || failedExecutions.items.length === 0 ? (
                  <div className="text-xs text-slate-500">No failed workflow executions in this namespace.</div>
                ) : (
                  <div className="space-y-2">
                    {failedExecutions.items.map((wf: any) => (
                      <div key={wf.id} className="bg-slate-800 p-2 rounded flex justify-between items-center text-xs border border-rose-500/20">
                        <span className="font-mono text-slate-300">{wf.id.substring(0, 8)} • {wf.businessReference || 'Workflow'}</span>
                        <span className="font-bold text-rose-400">{wf.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <Server className="text-blue-400" size={20} />
            <h2 className="text-lg font-bold">Worker & Task Intelligence</h2>
          </div>

          {isWorkerLoading ? (
            <div className="text-slate-500 text-sm">Analyzing worker telemetry...</div>
          ) : (
            <div className="space-y-6 flex-1">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="text-slate-400 text-xs mb-1">Total Failed Tasks</div>
                    <div className="text-3xl font-bold text-rose-500">{totalFailedTasks}</div>
                  </div>
                  <ZapOff className="text-rose-500/50" size={32} />
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="text-slate-400 text-xs mb-1">Workers w/ Task Errors</div>
                    <div className="text-3xl font-bold text-amber-500">{workersWithFailures.length}</div>
                  </div>
                  <Server className="text-amber-500/50" size={32} />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-700 rounded-lg flex flex-col h-48">
                <div className="p-3 border-b border-slate-700 text-sm font-bold text-slate-300">
                  Workers Exhibiting Task Failures
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {workersWithFailures.length === 0 ? (
                    <div className="text-slate-500 text-xs p-2">No active task failures detected.</div>
                  ) : (
                    workersWithFailures.map((w: any, idx: number) => (
                      <div key={w.instance_name || w.workerId || idx} className="bg-slate-800 p-2 rounded flex justify-between items-center text-xs border border-rose-500/20">
                        <span className="font-mono text-slate-300">{w.instance_name || w.workerId}</span>
                        <span className="font-bold text-rose-400">{w.failed_tasks ?? w.failedTasks} failed / {w.total_tasks ?? 0} total</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
