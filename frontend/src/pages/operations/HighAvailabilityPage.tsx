import React from 'react';
import { Layers, Cpu, Database, Server, Activity, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useHighAvailabilityStatus } from '../../api/hooks/useObservability';

function HaMetricCard({ icon: Icon, title, value, subtitle, status }: {
  icon: React.ElementType; title: string; value: string; subtitle?: string; status?: 'healthy' | 'degraded' | 'unknown';
}) {
  const borderColor = status === 'healthy' ? 'border-emerald-500/30' : status === 'degraded' ? 'border-rose-500/30' : 'border-slate-700';
  const iconColor = status === 'healthy' ? 'text-emerald-400' : status === 'degraded' ? 'text-rose-400' : 'text-slate-400';
  return (
    <div className={`bg-slate-800 border ${borderColor} p-5 rounded-xl`}>
      <div className={`flex items-center gap-2 text-sm mb-2 ${iconColor}`}><Icon size={16} />{title}</div>
      <div className="text-2xl font-bold text-slate-100">{value}</div>
      {subtitle && <div className="text-xs text-slate-400 mt-1">{subtitle}</div>}
    </div>
  );
}

export function HighAvailabilityPage() {
  const { data, isLoading } = useHighAvailabilityStatus();

  const overallHealthy = data?.overallStatus === 'HEALTHY';

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Layers className="text-blue-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">High Availability Monitoring</h1>
          <p className="text-sm text-slate-400">Real-time infrastructure redundancy and failover status</p>
        </div>
        {data && (
          <div className={`ml-auto flex items-center gap-2 px-4 py-2 rounded-xl border font-bold ${overallHealthy ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
            {overallHealthy ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
            {data?.overallStatus}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Loading HA status...</div>
      ) : (
        <>
          {/* Worker Nodes */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg">
            <div className="p-4 bg-slate-900 border-b border-slate-700">
              <h2 className="font-semibold flex items-center gap-2"><Cpu size={18} className="text-purple-400" /> Worker Node Distribution</h2>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
              <HaMetricCard icon={Cpu} title="Online" value={String(data?.workerNodes?.online ?? 0)}
                status={data?.workerNodes?.online > 0 ? 'healthy' : 'degraded'} />
              <HaMetricCard icon={Cpu} title="Offline" value={String(data?.workerNodes?.offline ?? 0)}
                status={data?.workerNodes?.offline > 0 ? 'degraded' : 'healthy'} />
              <HaMetricCard icon={Cpu} title="Draining" value={String(data?.workerNodes?.draining ?? 0)} status="unknown" />
              <HaMetricCard icon={CheckCircle2} title="Redundant" value={data?.workerNodes?.redundant ? 'YES' : 'NO'}
                status={data?.workerNodes?.redundant ? 'healthy' : 'degraded'}
                subtitle={data?.workerNodes?.redundant ? 'Multiple nodes online' : 'Single point of failure!'} />
            </div>
          </div>

          {/* Core Services */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Database */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg">
              <div className="p-4 bg-slate-900 border-b border-slate-700">
                <h2 className="font-semibold flex items-center gap-2"><Database size={18} className="text-cyan-400" /> PostgreSQL</h2>
              </div>
              <div className="p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Status</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${data?.database?.status === 'HEALTHY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {data?.database?.status}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Query Latency</span>
                  <span className="text-slate-200 font-mono">{data?.database?.latencyMs}ms</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Replication</span>
                  <span className="text-slate-200">{data?.database?.replication ?? 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Message Queue */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg">
              <div className="p-4 bg-slate-900 border-b border-slate-700">
                <h2 className="font-semibold flex items-center gap-2"><Activity size={18} className="text-pink-400" /> RabbitMQ Cluster</h2>
              </div>
              <div className="p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Status</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${data?.messageQueue?.status === 'HEALTHY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {data?.messageQueue?.status ?? 'UNKNOWN'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Queues</span>
                  <span className="text-slate-200 font-mono">{data?.messageQueue?.queueCount ?? 0}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-sm">Total Messages</span>
                  <span className="text-slate-200 font-mono">{data?.messageQueue?.totalMessages ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Overall */}
            <div className={`rounded-xl border shadow-lg flex flex-col items-center justify-center p-8 ${overallHealthy ? 'bg-emerald-500/5 border-emerald-500/30' : 'bg-rose-500/5 border-rose-500/30'}`}>
              <div className={`text-6xl mb-4 ${overallHealthy ? 'text-emerald-400' : 'text-rose-400'}`}>
                {overallHealthy ? '✓' : '✕'}
              </div>
              <div className={`text-xl font-bold ${overallHealthy ? 'text-emerald-400' : 'text-rose-400'}`}>
                {data?.overallStatus ?? 'CHECKING'}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Checked at: {data?.checkedAt ? new Date(data.checkedAt).toLocaleTimeString() : '—'}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
