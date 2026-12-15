import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ShieldAlert,
  Zap,
  Globe,
  Server,
  TrendingUp,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { apiClient } from '../../api/client';
import { commerceClient } from '../../api/commerce';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function ProductionWallboardPage() {
  const { tenantId, namespaceId } = useAppStore();
  const { recentEvents, connectionState } = useGlobalEventsContext();

  const { data: platformStatus } = useQuery({
    queryKey: ['wallboard-platform-status', tenantId, namespaceId],
    queryFn: async () => (await apiClient.get('/system/platform-status')).data,
    refetchInterval: 5000,
  });

  const { data: workers } = useQuery({
    queryKey: ['wallboard-workers', tenantId],
    queryFn: async () => {
      const res = await apiClient.get('/workers');
      return Array.isArray(res.data) ? res.data : res.data?.items || [];
    },
    refetchInterval: 5000,
  });

  const { data: queues } = useQuery({
    queryKey: ['wallboard-queues', tenantId],
    queryFn: async () => {
      const res = await apiClient.get('/system/queues');
      return Array.isArray(res.data) ? res.data : res.data?.items || [];
    },
    refetchInterval: 5000,
  });

  const { data: workflowAnalytics } = useQuery({
    queryKey: ['wallboard-workflow-analytics', tenantId, namespaceId],
    queryFn: async () => (await apiClient.get('/analytics/workflows')).data,
    refetchInterval: 5000,
  });

  const { data: activeCustomers } = useQuery({
    queryKey: ['wallboard-customers'],
    queryFn: async () => (await commerceClient.get('/customers/active')).data,
    refetchInterval: 5000,
  });

  const { data: alerts } = useQuery({
    queryKey: ['wallboard-alerts', tenantId],
    queryFn: async () => {
      const res = await apiClient.get('/alerts');
      return Array.isArray(res.data) ? res.data : res.data?.items || [];
    },
    refetchInterval: 10000,
  });

  const workerStats = useMemo(() => {
    const list = workers || [];
    const online = list.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status));
    const maxCap = online.reduce((sum: number, w: any) => sum + (w.maxConcurrency || 5), 0);
    const activeExecs = online.reduce((sum: number, w: any) => sum + (w.activeExecutionCount || 0), 0);
    const util = maxCap > 0 ? Math.round((activeExecs / maxCap) * 100) : 0;
    return { total: list.length, online: online.length, activeExecs, maxCap, util, list };
  }, [workers]);

  const queueStats = useMemo(() => {
    const list = queues || [];
    const pending = list.reduce((sum: number, q: any) => sum + (q.readyMessageCount ?? q.messages ?? 0), 0);
    const consumers = list.reduce((sum: number, q: any) => sum + (q.consumerCount ?? q.consumers ?? 0), 0);
    return { total: list.length, pending, consumers, list };
  }, [queues]);

  const activeAlerts = (alerts || []).filter((a: any) => a.status !== 'RESOLVED');
  const statusSummary = workflowAnalytics?.statusSummary || {};
  const completedWorkflows = Number(statusSummary.SUCCEEDED ?? 0);
  const failedWorkflows = Number(statusSummary.FAILED ?? 0) + Number(statusSummary.COMPENSATION_REQUIRED ?? 0);
  const totalWorkflows =
    Object.values(statusSummary).reduce((sum: number, v: any) => sum + Number(v || 0), 0) ||
    platformStatus?.totalWorkflows ||
    0;
  const totalTasks = platformStatus?.totalTasks ?? 0;
  const successRate =
    totalWorkflows > 0 ? (((totalWorkflows - failedWorkflows) / totalWorkflows) * 100).toFixed(1) : '100.0';

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0f18] text-[#00ffcc] font-mono overflow-auto flex flex-col p-4">
      <div className="flex justify-between items-center border-b border-[#00ffcc]/30 pb-4 mb-4">
        <div className="flex items-center gap-4">
          <Globe className="text-[#00ffcc]" size={32} />
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-widest uppercase">Global Ops Wallboard</h1>
            <div className="text-xs text-[#00ffcc]/70">
              TENANT: {tenantId || 'default'} | STREAM: {connectionState} | ONLINE WORKERS: {workerStats.online}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="text-xs text-[#00ffcc]/70 mb-1">ACTIVE ALERTS</div>
            <div className={`text-2xl font-bold ${activeAlerts.length > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
              {activeAlerts.length}
            </div>
          </div>
          <Link
            to="/dashboard"
            className="flex items-center gap-2 border border-[#00ffcc]/40 px-3 py-2 rounded text-xs hover:bg-[#00ffcc]/10 text-[#00ffcc]"
          >
            <ArrowLeft size={14} /> Exit Wallboard
          </Link>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-[#111a26] border border-[#00ffcc]/20 rounded p-4">
            <h2 className="text-[#00ffcc]/70 text-sm mb-2 flex items-center gap-2">
              <Activity size={16} /> LIVE STOREFRONT SESSIONS
            </h2>
            <div className="text-4xl font-bold mb-1 text-white">
              {(activeCustomers?.count ?? activeCustomers?.customers?.length ?? 0).toLocaleString()}
            </div>
            <div className="text-xs text-[#00ffcc]/50">ACTIVE SHOPPERS</div>
          </div>

          <div className="bg-[#111a26] border border-[#00ffcc]/20 rounded p-4">
            <h2 className="text-[#00ffcc]/70 text-sm mb-2 flex items-center gap-2">
              <TrendingUp size={16} /> ORCHESTRATION TOTALS
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-2xl font-bold text-white mb-1">{totalWorkflows}</div>
                <div className="text-xs text-[#00ffcc]/50">WORKFLOWS</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white mb-1">{totalTasks}</div>
                <div className="text-xs text-[#00ffcc]/50">TASK EXECS</div>
              </div>
            </div>
          </div>

          <div className="flex-1 bg-[#111a26] border border-[#00ffcc]/20 rounded p-4 flex flex-col">
            <h2 className="text-[#00ffcc]/80 text-sm mb-3 flex items-center gap-2 font-bold">
              <ShieldAlert size={16} /> LIVE PLATFORM ALERTS
            </h2>
            <div className="flex-1 overflow-auto space-y-2 max-h-64">
              {activeAlerts.length === 0 ? (
                <div className="text-xs text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 size={14} /> No active platform alerts
                </div>
              ) : (
                activeAlerts.slice(0, 8).map((alert: any, idx: number) => (
                  <div key={alert.id || idx} className="bg-amber-500/10 border border-amber-500/40 p-2 text-xs text-amber-300">
                    <div className="font-bold">{alert.severity || 'ALERT'}: {alert.title || alert.ruleName || 'Platform Alert'}</div>
                    <div className="text-slate-300 mt-0.5">{alert.message || alert.status}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Center Column */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="bg-[#111a26] border border-[#00ffcc]/20 rounded p-4 flex-1">
            <h2 className="text-[#00ffcc]/70 text-sm mb-4 flex items-center gap-2">
              <Server size={16} /> LIVE WORKER NODES & QUEUE BACKLOG
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              {workerStats.list.length === 0 ? (
                <div className="text-xs text-slate-400">No registered workers reported.</div>
              ) : (
                workerStats.list.map((w: any) => (
                  <div key={w.id || w.instanceName} className="border border-[#00ffcc]/30 bg-[#00ffcc]/5 rounded p-3 text-xs">
                    <div className="flex justify-between items-center font-bold text-white">
                      <span>{w.instanceName || w.id}</span>
                      <span className={['ONLINE', 'ACTIVE', 'IDLE', 'BUSY'].includes(w.status) ? 'text-emerald-400' : 'text-red-400'}>{w.status}</span>
                    </div>
                    <div className="text-[#00ffcc]/60 mt-1">
                      Slots: {w.activeExecutionCount || 0} / {w.maxConcurrency || 5}
                    </div>
                  </div>
                ))
              )}
            </div>

            <h3 className="text-[#00ffcc]/70 text-xs uppercase mb-2">RabbitMQ Queues ({queueStats.total})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {queueStats.list.slice(0, 8).map((q: any, idx: number) => (
                <div key={q.queueName || q.name || idx} className="border border-slate-700 bg-slate-900/60 rounded p-2 text-xs flex justify-between">
                  <span className="text-slate-200 truncate mr-2">{q.queueName || q.name}</span>
                  <span className="text-amber-300">{q.readyMessageCount ?? q.messages ?? 0} queued</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-[#111a26] border border-[#00ffcc]/20 rounded p-4">
            <h2 className="text-[#00ffcc]/70 text-sm mb-2 flex items-center gap-2">
              <Zap size={16} /> WORKER CAPACITY
            </h2>
            <div className="flex items-end gap-2 mb-2">
              <div className={`text-4xl font-bold ${workerStats.util > 80 ? 'text-red-400' : 'text-white'}`}>
                {workerStats.util}%
              </div>
              <div className="text-xs text-[#00ffcc]/50 pb-1">
                {workerStats.activeExecs}/{workerStats.maxCap} SLOTS
              </div>
            </div>
            <div className="w-full bg-slate-900 h-2 mt-2">
              <div
                className={`h-full ${workerStats.util > 80 ? 'bg-red-500' : 'bg-[#00ffcc]'}`}
                style={{ width: `${Math.min(100, workerStats.util)}%` }}
              />
            </div>
          </div>

          <div className="bg-[#111a26] border border-[#00ffcc]/20 rounded p-4">
            <h2 className="text-[#00ffcc]/70 text-sm mb-2">WORKFLOW HEALTH</h2>
            <div className="text-3xl font-bold text-white mb-2">{successRate}% Success</div>
            <div className="flex justify-between text-xs text-[#00ffcc]/60">
              <span>COMPLETED: {completedWorkflows}</span>
              <span>FAILED: {failedWorkflows}</span>
            </div>
          </div>

          <div className="flex-1 bg-[#111a26] border border-[#00ffcc]/20 rounded p-4 flex flex-col">
            <h2 className="text-[#00ffcc]/70 text-sm mb-3">LIVE EVENT STREAM ({recentEvents.length})</h2>
            <div className="flex-1 overflow-auto space-y-2 max-h-64">
              {recentEvents.length === 0 ? (
                <div className="text-xs text-slate-400">Waiting for live SSE events...</div>
              ) : (
                recentEvents.slice(0, 15).map((ev: any, i: number) => (
                  <div key={ev.id || ev.eventId || i} className="text-xs border-b border-slate-800 pb-1">
                    <div className="text-[#00ffcc]/60">
                      [{ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : 'LIVE'}] {ev.eventType}
                    </div>
                    <div className="text-slate-300 truncate">{ev.workflowExecutionId || ev.orderId || ev.taskExecutionId || 'Event recorded'}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
