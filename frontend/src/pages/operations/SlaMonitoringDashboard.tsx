import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSlaAnalytics } from '../../api/analytics';
import { Clock, AlertTriangle, ShieldAlert } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { useAppStore } from '../../hooks/useAppStore';

export function SlaMonitoringDashboard() {
  const { namespaceId } = useAppStore();

  const { data, isLoading } = useQuery({
    queryKey: ['sla-analytics', namespaceId],
    queryFn: () => {
      if (!namespaceId) return null;
      return fetchSlaAnalytics(namespaceId);
    },
    enabled: !!namespaceId,
    refetchInterval: 10000,
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'OPERATOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <Clock className="text-rose-400" size={28} />
          <h1 className="text-2xl font-bold">SLA Monitoring Dashboard</h1>
        </div>

        {!namespaceId ? (
          <div className="text-center text-amber-500 py-8 bg-slate-800 rounded-xl border border-slate-700">
            Please select a namespace first.
          </div>
        ) : isLoading ? (
          <div className="text-center text-slate-500 py-8">Loading SLA data...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
            {/* Task SLA Violations */}
            <div className="border border-slate-700 bg-slate-800 rounded-xl shadow-lg flex flex-col">
              <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                <h2 className="font-semibold flex items-center gap-2 text-rose-400">
                  <AlertTriangle size={18} /> Task SLA Violations
                </h2>
                <span className="bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded font-bold text-xs">
                  {data?.taskViolations?.length || 0} violations
                </span>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
                {data?.taskViolations?.length === 0 ? (
                  <div className="text-center text-emerald-500 py-8">No task SLA violations!</div>
                ) : (
                  <div className="space-y-3">
                    {data?.taskViolations?.map((v: any) => (
                      <div key={v.id} className="bg-slate-900 border border-rose-500/30 p-3 rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-mono text-sm text-cyan-400">{v.id.substring(0,8)}...</h4>
                          <span className="text-xs px-2 py-0.5 rounded font-bold bg-rose-500/20 text-rose-400">
                            {v.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          <p>Def ID: {v.task_definition_id.substring(0,8)}</p>
                          <p className="mt-1">
                            <span className="font-bold text-slate-300">Duration:</span> {v.duration.toFixed(2)}s 
                            <span className="mx-2 text-rose-400">(&gt; {v.sla_seconds}s SLA)</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Workflow SLA Violations */}
            <div className="border border-slate-700 bg-slate-800 rounded-xl shadow-lg flex flex-col">
              <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                <h2 className="font-semibold flex items-center gap-2 text-amber-400">
                  <ShieldAlert size={18} /> Workflow SLA Violations
                </h2>
                <span className="bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded font-bold text-xs">
                  {data?.workflowViolations?.length || 0} violations
                </span>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
                {data?.workflowViolations?.length === 0 ? (
                  <div className="text-center text-emerald-500 py-8">No workflow SLA violations!</div>
                ) : (
                  <div className="space-y-3">
                    {data?.workflowViolations?.map((v: any) => (
                      <div key={v.id} className="bg-slate-900 border border-amber-500/30 p-3 rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-mono text-sm text-cyan-400">{v.id.substring(0,8)}...</h4>
                          <span className="text-xs px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-400">
                            {v.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          <p>Def ID: {v.workflow_definition_id.substring(0,8)}</p>
                          <p className="mt-1">
                            <span className="font-bold text-slate-300">Duration:</span> {v.duration.toFixed(2)}s 
                            <span className="mx-2 text-amber-400">(&gt; {v.sla_seconds}s SLA)</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </RequireRole>
  );
}
