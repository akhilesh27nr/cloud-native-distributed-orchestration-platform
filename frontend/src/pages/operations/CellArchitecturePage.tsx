import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchCells } from '../../api/scalability';
import { Layout, CheckCircle2, XCircle, Server, Database } from 'lucide-react';

export function CellArchitecturePage() {
  const { data: cells = [], isLoading } = useQuery({
    queryKey: ['cells'],
    queryFn: fetchCells,
    refetchInterval: 20000,
  });

  const healthy = (cells as any[]).filter((c: any) => c.healthy !== false).length;

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Layout className="text-purple-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Cell-Based Architecture</h1>
            <p className="text-sm text-slate-400">Platform cells — isolated deployment units with full stack</p>
          </div>
        </div>
        <div className="flex gap-3">
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-2 text-sm">
            <span className="text-emerald-400 font-bold">{healthy}</span> <span className="text-slate-400">Healthy</span>
          </div>
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg px-4 py-2 text-sm">
            <span className="text-rose-400 font-bold">{(cells as any[]).length - healthy}</span> <span className="text-slate-400">Unhealthy</span>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Loading cell data...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {(cells as any[]).map((cell: any, i: number) => {
            const isHealthy = cell.healthy !== false;
            return (
              <div key={cell.cellId ?? i} className={`border rounded-xl p-5 shadow-lg ${isHealthy ? 'border-purple-500/30 bg-purple-500/5' : 'border-rose-500/30 bg-rose-500/5'}`}>
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Layout size={18} className={isHealthy ? 'text-purple-400' : 'text-rose-400'} />
                    <h3 className="font-bold text-slate-100">{cell.cellId ?? `cell-${i + 1}`}</h3>
                  </div>
                  {isHealthy
                    ? <CheckCircle2 size={20} className="text-emerald-400" />
                    : <XCircle size={20} className="text-rose-400" />}
                </div>

                {/* Components */}
                <div className="space-y-2 mb-4">
                  {[
                    { name: 'Control Plane', icon: Server, status: isHealthy },
                    { name: 'RabbitMQ', icon: Server, status: isHealthy },
                    { name: 'PostgreSQL', icon: Database, status: isHealthy },
                    { name: 'Redis', icon: Database, status: isHealthy },
                    { name: 'Workers', icon: Server, status: (cell.activeWorkers ?? 0) > 0 },
                  ].map(({ name, icon: Icon, status }) => (
                    <div key={name} className="flex items-center justify-between text-sm bg-slate-800/60 px-3 py-2 rounded-lg">
                      <div className="flex items-center gap-2 text-slate-300"><Icon size={14} className="text-slate-400" />{name}</div>
                      <span className={`text-xs font-bold ${status ? 'text-emerald-400' : 'text-rose-400'}`}>{status ? 'OK' : 'DOWN'}</span>
                    </div>
                  ))}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-700 pt-3">
                  <div>
                    <div className="text-lg font-bold text-purple-400">{cell.tenantCount ?? 0}</div>
                    <div className="text-xs text-slate-400">Tenants</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-cyan-400">{cell.activeWorkers ?? 0}</div>
                    <div className="text-xs text-slate-400">Workers</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-slate-300">{cell.region ?? 'local'}</div>
                    <div className="text-xs text-slate-400">Region</div>
                  </div>
                </div>

                {cell.status && (
                  <div className="mt-3 text-xs text-slate-500 text-center">Status: {cell.status}</div>
                )}
                {cell.cellUrl && (
                  <div className="mt-1 text-xs text-slate-500 text-center truncate" title={cell.cellUrl}>{cell.cellUrl}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <h3 className="font-semibold text-slate-200 mb-2">Cell Isolation Policy</h3>
        <p className="text-sm text-slate-400">Each cell is a fully isolated unit with its own Control Plane, RabbitMQ broker, PostgreSQL instance, Redis cache, MinIO object store, and worker fleet. Tenant rebalancing across cells is available via the rebalance API.</p>
      </div>
    </div>
  );
}
