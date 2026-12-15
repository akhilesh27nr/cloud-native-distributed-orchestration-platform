import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchRegions } from '../../api/scalability';
import { Globe, Activity, Server, Wifi, CheckCircle2, AlertTriangle } from 'lucide-react';

const ENV_COLORS: Record<string, string> = {
  HEALTHY: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5',
  DEGRADED: 'text-amber-400 border-amber-500/30 bg-amber-500/5',
  OFFLINE: 'text-rose-400 border-rose-500/30 bg-rose-500/5',
};

export function MultiRegionPage() {
  const { data: regions = [], isLoading } = useQuery({
    queryKey: ['regions'],
    queryFn: fetchRegions,
    refetchInterval: 20000,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Globe className="text-blue-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Multi-Region Architecture</h1>
          <p className="text-sm text-slate-400">Active deployment regions and cross-region health status</p>
        </div>
        <div className="ml-auto bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-sm">
          <span className="text-slate-400">Total Regions: </span>
          <span className="text-blue-400 font-bold">{regions.length}</span>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Loading region data...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {(regions as any[]).map((region: any, i: number) => {
            const status = region.status ?? 'HEALTHY';
            const colors = ENV_COLORS[status] ?? ENV_COLORS.HEALTHY;
            return (
              <div key={region.region ?? i} className={`border rounded-xl p-5 shadow-lg ${colors}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Globe size={20} />
                    <h3 className="text-lg font-bold">{region.region}</h3>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded border font-bold ${colors}`}>{status}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold">{region.cellCount ?? 1}</div>
                    <div className="text-xs text-slate-400 mt-1">Cells</div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold">{region.activeWorkers ?? 0}</div>
                    <div className="text-xs text-slate-400 mt-1">Workers</div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold">{region.totalTenants ?? 0}</div>
                    <div className="text-xs text-slate-400 mt-1">Tenants</div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                    <div className={`text-2xl font-bold ${(region.latencyMs ?? 0) < 100 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {region.latencyMs ?? 0}ms
                    </div>
                    <div className="text-xs text-slate-400 mt-1">Latency</div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs">
                  {status === 'HEALTHY' ? <CheckCircle2 size={14} className="text-emerald-400" /> : <AlertTriangle size={14} className="text-amber-400" />}
                  <span className="text-slate-400">
                    Last seen: {region.lastSeen ? new Date(region.lastSeen).toLocaleString() : 'Now'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Summary */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <h3 className="font-semibold mb-3 text-slate-200 flex items-center gap-2"><Wifi size={18} className="text-blue-400" /> Architecture Notes</h3>
        <ul className="text-sm text-slate-400 space-y-1">
          <li>• Regions are derived from registered cells. Register cells with <code className="text-cyan-400">/internal/v1/admin/tenants</code>.</li>
          <li>• Latency shown is the local DB ping — real multi-region would proxy health checks.</li>
          <li>• Worker distribution shows globally online workers. Per-region routing requires cell–worker binding.</li>
        </ul>
      </div>
    </div>
  );
}
