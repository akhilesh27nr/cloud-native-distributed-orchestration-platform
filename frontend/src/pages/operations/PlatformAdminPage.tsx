import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPlatformStatus, fetchSystemDiagnostics, fetchConfigHistory } from '../../api/system';
import { fetchEnvironments } from '../../api/environments';
import { Settings, ShieldAlert, Users, Server, Database, Activity, GitBranch, Cpu, History, Clock } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { safeFormatDate } from '../../utils/formatters';

export function PlatformAdminPage() {
  const [historyPage, setHistoryPage] = useState(0);

  const { data: status, isLoading: statusLoading } = useQuery({
    queryKey: ['platform-status'],
    queryFn: fetchPlatformStatus,
    refetchInterval: 15000,
  });

  const { data: environments, isLoading: envLoading } = useQuery({
    queryKey: ['environments'],
    queryFn: fetchEnvironments,
  });

  const { data: diagnostics, isLoading: diagLoading } = useQuery({
    queryKey: ['system-diagnostics'],
    queryFn: fetchSystemDiagnostics,
    refetchInterval: 30000,
  });

  const { data: configHistory, isLoading: historyLoading } = useQuery({
    queryKey: ['config-history', historyPage],
    queryFn: () => fetchConfigHistory(undefined, historyPage, 10),
  });

  const prodEnv = environments?.find((e: any) => e.envType === 'PRODUCTION') || environments?.[0];

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200 p-6 overflow-y-auto">
        <div className="flex items-center gap-3">
          <Settings className="text-blue-400" size={28} />
          <h1 className="text-2xl font-bold">Platform Administration Overview</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Runtime Information (Item 234) */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg p-6">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2 border-b border-slate-700 pb-2 text-slate-100">
              <Server size={20} className="text-emerald-400" /> Environment & Runtime
            </h2>
            {envLoading || diagLoading ? (
              <div className="text-center py-8 text-slate-500 animate-pulse">Loading runtime...</div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-900 p-3 rounded border border-slate-700">
                    <div className="text-xs text-slate-400 mb-1">Environment</div>
                    <div className="font-semibold">{prodEnv?.name || 'Unknown'} <span className="text-xs ml-2 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">{prodEnv?.envType}</span></div>
                  </div>
                  <div className="bg-slate-900 p-3 rounded border border-slate-700">
                    <div className="text-xs text-slate-400 mb-1 flex items-center gap-1"><GitBranch size={12}/> Platform Version</div>
                    <div className="font-semibold">{prodEnv?.currentVersion || 'N/A'}</div>
                  </div>
                </div>

                <div className="bg-slate-900 p-4 rounded border border-slate-700">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 border-b border-slate-800 pb-2"><Cpu size={14}/> Backend Diagnostics</h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div className="text-slate-400">VM Name:</div>
                    <div className="text-right truncate">{diagnostics?.runtime?.vmName}</div>
                    <div className="text-slate-400">VM Version:</div>
                    <div className="text-right">{diagnostics?.runtime?.vmVersion}</div>
                    <div className="text-slate-400">Uptime:</div>
                    <div className="text-right">{diagnostics?.runtime?.uptimeMs ? Math.round(diagnostics.runtime.uptimeMs / 3600000) : 0} hours</div>
                    <div className="text-slate-400">Threads:</div>
                    <div className="text-right">{diagnostics?.threads?.count}</div>
                    <div className="text-slate-400">Heap Used:</div>
                    <div className="text-right">
                      {diagnostics?.jvmHeap?.usedMb} MB ({Math.round(diagnostics?.jvmHeap?.usedPercent || 0)}%)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Platform Status Aggregation */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg p-6">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2 border-b border-slate-700 pb-2 text-slate-100">
              <Activity size={20} className="text-cyan-400" /> Platform Metrics
            </h2>
            {statusLoading ? (
              <div className="text-center py-8 text-slate-500 animate-pulse">Loading status...</div>
            ) : (
              <div className="grid grid-cols-2 gap-4 h-full">
                <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
                  <Users size={24} className="text-indigo-400 mb-2" />
                  <span className="text-3xl font-bold text-slate-100">{status?.totalTenants || 0}</span>
                  <span className="text-sm text-slate-400">Tenants</span>
                </div>
                <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
                  <Database size={24} className="text-emerald-400 mb-2" />
                  <span className="text-3xl font-bold text-slate-100">{status?.totalNamespaces || 0}</span>
                  <span className="text-sm text-slate-400">Namespaces</span>
                </div>
                <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
                  <Activity size={24} className="text-amber-400 mb-2" />
                  <span className="text-3xl font-bold text-slate-100">{status?.totalWorkflows || 0}</span>
                  <span className="text-sm text-slate-400">Workflows Executed</span>
                </div>
                <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg flex flex-col items-center justify-center">
                  <Server size={24} className="text-blue-400 mb-2" />
                  <span className="text-3xl font-bold text-slate-100">{status?.onlineWorkers || 0}</span>
                  <span className="text-sm text-slate-400">Workers Online</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Admin Change History (Item 238) */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg p-6 mt-2 flex-1 flex flex-col min-h-[400px]">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2 border-b border-slate-700 pb-2 text-slate-100">
            <History size={20} className="text-rose-400" /> Administrative Change History
          </h2>
          {historyLoading ? (
            <div className="text-center py-8 text-slate-500 animate-pulse">Loading history...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 text-sm">
                    <th className="pb-3 px-2 font-medium">Time</th>
                    <th className="pb-3 px-2 font-medium">Target</th>
                    <th className="pb-3 px-2 font-medium">Actor</th>
                    <th className="pb-3 px-2 font-medium">Action / Reason</th>
                    <th className="pb-3 px-2 font-medium">Values (Old → New)</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {configHistory?.content?.map((record: any) => (
                    <tr key={record.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                      <td className="py-3 px-2 whitespace-nowrap text-slate-400 flex items-center gap-1">
                        <Clock size={12} /> {safeFormatDate(record.changedAt, 'MMM dd, HH:mm:ss')}
                      </td>
                      <td className="py-3 px-2 font-mono text-xs text-indigo-300">
                        {record.configKey}
                        {record.tenantId !== 'SYSTEM' && <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">Tenant: {record.tenantId}</span>}
                      </td>
                      <td className="py-3 px-2 text-slate-300">{record.changedBy}</td>
                      <td className="py-3 px-2 text-slate-300 max-w-[200px] truncate" title={record.changeReason}>{record.changeReason || 'Config update'}</td>
                      <td className="py-3 px-2 font-mono text-xs max-w-[250px] truncate">
                        {record.oldValue ? <span className="line-through text-rose-400 opacity-75 mr-2">{record.oldValue}</span> : <span className="text-slate-500 italic mr-2">none</span>}
                        <span className="text-emerald-400">→ {record.newValue}</span>
                      </td>
                    </tr>
                  ))}
                  {(!configHistory?.content || configHistory.content.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No administrative changes recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 flex justify-between items-center text-sm">
            <span className="text-slate-400">
              Showing page {historyPage + 1} of {configHistory?.totalPages || 1}
            </span>
            <div className="flex gap-2">
              <button 
                onClick={() => setHistoryPage(p => Math.max(0, p - 1))}
                disabled={historyPage === 0}
                className="px-3 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 rounded"
              >
                Previous
              </button>
              <button 
                onClick={() => setHistoryPage(p => p + 1)}
                disabled={historyPage >= (configHistory?.totalPages || 1) - 1}
                className="px-3 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 rounded"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
