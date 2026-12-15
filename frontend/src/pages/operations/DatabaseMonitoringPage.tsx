import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { Database, HardDrive, Activity, AlertTriangle, Layers } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

const fetchDatabaseAnalytics = async () => {
  const { data } = await apiClient.get('/v1/analytics/database');
  return data;
};

export function DatabaseMonitoringPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['database-analytics'],
    queryFn: fetchDatabaseAnalytics,
    refetchInterval: 5000,
  });

  if (isLoading) {
    return <div className="p-8 text-center text-slate-400">Connecting to PostgreSQL...</div>;
  }

  if (data?.error) {
    return (
      <div className="p-8 text-center text-rose-400">
        <AlertTriangle size={48} className="mx-auto mb-4" />
        <h2 className="text-xl font-bold">Database Error</h2>
        <p>{data.error}</p>
      </div>
    );
  }

  const { activeConnections, databaseSize, transactions, slowQueries } = data || {};

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'OPERATOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <Database className="text-blue-500" size={28} />
          <h1 className="text-2xl font-bold">PostgreSQL Operations</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <Activity size={18} className="text-emerald-500" />
              <h3 className="font-semibold text-sm">Active Connections</h3>
            </div>
            <p className="text-3xl font-bold text-slate-200">{activeConnections}</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <HardDrive size={18} className="text-blue-400" />
              <h3 className="font-semibold text-sm">Database Size</h3>
            </div>
            <p className="text-3xl font-bold text-slate-200">{databaseSize}</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <Layers size={18} className="text-purple-400" />
              <h3 className="font-semibold text-sm">Total Commits</h3>
            </div>
            <p className="text-3xl font-bold text-slate-200">{transactions?.xact_commit?.toLocaleString() || 0}</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <AlertTriangle size={18} className="text-rose-500" />
              <h3 className="font-semibold text-sm">Total Rollbacks</h3>
            </div>
            <p className="text-3xl font-bold text-slate-200">{transactions?.xact_rollback?.toLocaleString() || 0}</p>
          </div>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold">Active Slow Queries (&gt; 2s)</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {slowQueries?.length === 0 ? (
              <div className="text-slate-500 text-center py-8">No slow queries detected. Database is healthy.</div>
            ) : (
              <div className="space-y-3">
                {slowQueries?.map((q: any) => (
                  <div key={q.pid} className="p-4 bg-slate-900/50 border border-rose-500/50 rounded-lg flex flex-col gap-2">
                    <div className="flex justify-between items-center text-rose-400">
                      <span className="font-bold">PID: {q.pid}</span>
                      <span className="font-mono text-sm">{parseFloat(q.duration_seconds).toFixed(2)}s</span>
                    </div>
                    <pre className="text-xs font-mono text-slate-400 whitespace-pre-wrap bg-slate-950 p-2 rounded border border-slate-800">
                      {q.query}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
