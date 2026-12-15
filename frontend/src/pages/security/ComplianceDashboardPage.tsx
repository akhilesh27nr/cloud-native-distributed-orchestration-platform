import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchComplianceScores, runComplianceCheck } from '../../api/advanced';
import { fetchAuditMetrics } from '../../api/audit';
import { ShieldCheck, AlertOctagon, Play, CheckCircle, Key, UserX, Settings, DownloadCloud } from 'lucide-react';

export function ComplianceDashboardPage() {
  const queryClient = useQueryClient();

  const { data: scores = [], isLoading: isLoadingScores } = useQuery({
    queryKey: ['compliance'],
    queryFn: fetchComplianceScores,
    refetchInterval: 30000,
  });

  const { data: metrics, isLoading: isLoadingMetrics } = useQuery({
    queryKey: ['audit-metrics'],
    queryFn: fetchAuditMetrics,
    refetchInterval: 30000,
  });

  const checkMutation = useMutation({
    mutationFn: runComplianceCheck,
    onSuccess: () => {
      alert('Compliance verification scan started in background.');
      queryClient.invalidateQueries({ queryKey: ['compliance'] });
    }
  });

  const avgScore = scores.length > 0 ? scores.reduce((acc, curr) => acc + curr.score, 0) / scores.length : 0;

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-teal-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Compliance & Security Dashboard</h1>
            <p className="text-sm text-slate-400">Monitor internal compliance against SLA, security, and data policies. Audit evidence is continuously collected.</p>
          </div>
        </div>
        <button onClick={() => checkMutation.mutate()} disabled={checkMutation.isPending} 
                className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 px-4 py-2 rounded-lg font-semibold transition-colors">
          <Play size={16} /> Run Full Verification
        </button>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg p-6 flex flex-col md:flex-row items-center gap-8">
        <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
            <path className="text-slate-700" strokeWidth="3" stroke="currentColor" fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            <path className={`${avgScore > 90 ? 'text-teal-400' : 'text-amber-400'} transition-all duration-1000 ease-out`} 
              strokeDasharray={`${avgScore}, 100`} strokeWidth="3" stroke="currentColor" fill="none" strokeLinecap="round"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold">{Math.round(avgScore)}%</span>
            <span className="text-[10px] text-slate-400 uppercase tracking-widest">Global</span>
          </div>
        </div>
        <div className="flex-1 space-y-2">
          <h2 className="text-xl font-semibold">Continuous Compliance Status</h2>
          <p className="text-sm text-slate-400">
            The platform continuously verifies configurations and produces audit evidence. 
            Scores above 90% indicate passing internal health criteria. 
            <strong> Note: </strong> These scores reflect internal programmatic checks and do not represent formal regulatory compliance certifications (e.g., SOC 2, PCI-DSS).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-400 mb-1">Auth & Permission Events</div>
            <div className="text-2xl font-bold text-slate-200">{metrics?.authEvents || 0}</div>
          </div>
          <Key className="text-purple-400 opacity-50" size={32} />
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-400 mb-1">Failed Access Attempts</div>
            <div className="text-2xl font-bold text-rose-400">{metrics?.failedAccess || 0}</div>
          </div>
          <UserX className="text-rose-400 opacity-50" size={32} />
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-400 mb-1">Config Changes</div>
            <div className="text-2xl font-bold text-cyan-400">{metrics?.configChanges || 0}</div>
          </div>
          <Settings className="text-cyan-400 opacity-50" size={32} />
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-400 mb-1">Export Activity</div>
            <div className="text-2xl font-bold text-emerald-400">{metrics?.exportActivity || 0}</div>
          </div>
          <DownloadCloud className="text-emerald-400 opacity-50" size={32} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoadingScores ? (
          <div className="col-span-full text-center text-slate-500 py-10">Loading compliance data...</div>
        ) : (
          scores.map((r) => {
            const hasViolations = r.violationsCount > 0;
            let details = { violations: [] };
            try { details = JSON.parse(r.detailsJson || '{}'); } catch {}

            return (
              <div key={r.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="font-bold text-slate-200">{r.category}</div>
                  <div className={`px-2 py-0.5 rounded text-xs font-bold border ${hasViolations ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-teal-500/20 text-teal-400 border-teal-500/30'}`}>
                    {r.score}%
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  {hasViolations ? <AlertOctagon size={20} className="text-rose-400" /> : <CheckCircle size={20} className="text-teal-400" />}
                  <span className={`text-sm font-semibold ${hasViolations ? 'text-rose-300' : 'text-teal-300'}`}>
                    {hasViolations ? `${r.violationsCount} Active Violations` : 'All Checks Passed'}
                  </span>
                </div>

                {hasViolations && details.violations && (
                  <ul className="bg-rose-950/30 rounded border border-rose-900 p-3 text-xs text-rose-300 space-y-1 mb-4 flex-1">
                    {details.violations.map((v: string, i: number) => (
                      <li key={i} className="list-disc ml-4">{v}</li>
                    ))}
                  </ul>
                )}

                <div className="mt-auto pt-4 border-t border-slate-700 text-xs text-slate-500 flex justify-between items-center">
                  <span>Last verified:</span>
                  <span className="font-mono">{new Date(r.checkedAt!).toLocaleTimeString()}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
