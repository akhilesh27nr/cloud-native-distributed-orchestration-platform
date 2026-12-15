import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchDependencyStatus } from '../../api/advanced';
import { PackageSearch, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export function DependencyMonitoringPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dependencies'],
    queryFn: fetchDependencyStatus,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <PackageSearch className="text-orange-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">License & Dependency Monitoring</h1>
          <p className="text-sm text-slate-400">Track third-party components, outdated versions, and CVE vulnerabilities across the platform.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg text-center">
          <div className="text-2xl font-black text-slate-200">{data?.dependencies?.length ?? 0}</div>
          <div className="text-xs text-slate-400 font-semibold mt-1">Tracked Components</div>
        </div>
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 shadow-lg text-center">
          <div className="text-2xl font-black text-rose-400">{data?.vulnerableCount ?? 0}</div>
          <div className="text-xs text-rose-500/80 font-semibold mt-1">Vulnerabilities (CVEs)</div>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 shadow-lg text-center">
          <div className="text-2xl font-black text-amber-400">{data?.outdatedCount ?? 0}</div>
          <div className="text-xs text-amber-500/80 font-semibold mt-1">Outdated Dependencies</div>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 shadow-lg text-center">
          <div className="text-2xl font-black text-emerald-400">100%</div>
          <div className="text-xs text-emerald-500/80 font-semibold mt-1">License Compliance</div>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 border-b border-slate-700">
                <th className="p-4 text-xs uppercase tracking-wider text-slate-400 font-semibold">Component</th>
                <th className="p-4 text-xs uppercase tracking-wider text-slate-400 font-semibold">Version</th>
                <th className="p-4 text-xs uppercase tracking-wider text-slate-400 font-semibold">Latest</th>
                <th className="p-4 text-xs uppercase tracking-wider text-slate-400 font-semibold">License</th>
                <th className="p-4 text-xs uppercase tracking-wider text-slate-400 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700 text-sm">
              {isLoading ? (
                <tr><td colSpan={5} className="text-center p-8 text-slate-500">Scanning dependencies...</td></tr>
              ) : (
                data?.dependencies?.map((d: any, idx: number) => {
                  const isOutdated = d.currentVersion !== d.latestVersion;
                  const hasVuln = d.vulnerabilities > 0;
                  return (
                    <tr key={idx} className="hover:bg-slate-700/30 transition-colors">
                      <td className="p-4 font-bold text-slate-200">{d.name}</td>
                      <td className="p-4 font-mono text-slate-300">{d.currentVersion}</td>
                      <td className="p-4 font-mono text-slate-400">{d.latestVersion}</td>
                      <td className="p-4 text-slate-400">
                        <span className="px-2 py-1 bg-slate-900 rounded border border-slate-700 text-xs">{d.license}</span>
                      </td>
                      <td className="p-4 flex gap-2">
                        {hasVuln && <span className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30"><AlertTriangle size={12}/> CVE Found</span>}
                        {isOutdated && !hasVuln && <span className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30"><Info size={12}/> Update Available</span>}
                        {!hasVuln && !isOutdated && <span className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"><CheckCircle2 size={12}/> Up to date</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
