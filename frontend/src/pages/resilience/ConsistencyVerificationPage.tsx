import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, AlertTriangle, CheckCircle } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { runConsistencyCheck } from '../../api/consistency';

export function ConsistencyVerificationPage() {
  const { data: report, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['consistency'],
    queryFn: runConsistencyCheck,
    refetchOnWindowFocus: false,
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="text-emerald-400" size={28} />
            <h1 className="text-2xl font-bold">End-to-End Consistency Verification</h1>
          </div>
          <button
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            {isLoading || isRefetching ? 'Verifying...' : 'Run Cross-Check Now'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg">
            <div className="text-slate-400 text-sm mb-2">Overall Status</div>
            <div className="flex items-center gap-2">
              {report?.status === 'HEALTHY' ? (
                <CheckCircle className="text-emerald-500" size={24} />
              ) : (
                <AlertTriangle className="text-amber-500" size={24} />
              )}
              <div className={`text-xl font-bold ${report?.status === 'HEALTHY' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {report?.status || 'UNKNOWN'}
              </div>
            </div>
          </div>
          
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg">
            <div className="text-slate-400 text-sm mb-2">Active Orders Cross-Checked</div>
            <div className="text-2xl font-bold text-white">{report?.checkedOrders ?? 0}</div>
          </div>
          
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg">
            <div className="text-slate-400 text-sm mb-2">Anomalies Detected</div>
            <div className={`text-2xl font-bold ${(report?.anomalyCount ?? 0) > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {report?.anomalyCount ?? 0}
            </div>
          </div>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700">
            <h2 className="font-semibold">Anomaly Details</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {isLoading ? (
              <div className="text-center text-slate-500 py-8">Running deep consistency checks across ShopSphere & Control Plane...</div>
            ) : report?.anomalies && report.anomalies.length > 0 ? (
              <ul className="space-y-3">
                {report.anomalies.map((anomaly, i) => (
                  <li key={i} className="flex gap-3 bg-slate-900 p-4 rounded-lg border border-rose-900/50">
                    <AlertTriangle className="text-rose-500 shrink-0" size={20} />
                    <span className="text-rose-200">{anomaly}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                <ShieldCheck size={48} className="text-emerald-500/50 mb-4" />
                <p className="text-lg">No anomalies found.</p>
                <p className="text-sm">ShopSphere state matches Control Plane workflows.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
