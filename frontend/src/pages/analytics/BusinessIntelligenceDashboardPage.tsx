import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp, Activity, Box, Server, ShoppingCart, BarChart3, RefreshCw, Gauge
} from 'lucide-react';
import { fetchExecutiveOverview } from '../../api/advanced';
import { fetchCapacityAnalytics, fetchUsageAnalytics } from '../../api/analytics';
import {
  useWorkflowAnalytics,
  useFunnelAnalytics,
  useFulfillmentAnalytics,
  useWorkerAnalytics,
  useQueueAnalytics,
  useSlaAnalytics,
} from '../../api/hooks/useAnalytics';

export function BusinessIntelligenceDashboardPage() {
  const [activeTab, setActiveTab] = useState('executive');
  const [lastRefreshed, setLastRefreshed] = useState(new Date().toLocaleTimeString());

  const TABS = [
    { id: 'executive', label: 'Executive Overview', icon: <TrendingUp size={16} /> },
    { id: 'orders', label: 'Order Funnel', icon: <ShoppingCart size={16} /> },
    { id: 'workflows', label: 'Workflow Performance & SLA', icon: <Activity size={16} /> },
    { id: 'fulfillment', label: 'Fulfillment Stages', icon: <Box size={16} /> },
    { id: 'workers', label: 'Workers & Queues', icon: <Server size={16} /> },
    { id: 'capacity', label: 'Capacity & Usage', icon: <Gauge size={16} /> },
  ];

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="text-emerald-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Business Intelligence</h1>
            <p className="text-sm text-slate-400">Live platform volume, fulfillment performance, and operational KPIs</p>
          </div>
        </div>
        <button
          onClick={() => setLastRefreshed(new Date().toLocaleTimeString())}
          className="flex items-center gap-3 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg"
        >
          <RefreshCw size={14} className="text-emerald-400" />
          Updated: {lastRefreshed}
        </button>
      </div>

      <div className="flex border-b border-slate-700 overflow-x-auto custom-scrollbar shrink-0">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === 'executive' && <ExecutiveOverviewTab />}
        {activeTab === 'orders' && <OrderFunnelTab />}
        {activeTab === 'workflows' && <WorkflowPerformanceTab />}
        {activeTab === 'fulfillment' && <FulfillmentTab />}
        {activeTab === 'workers' && <WorkerQueueTab />}
        {activeTab === 'capacity' && <CapacityUsageTab />}
      </div>
    </div>
  );
}

function ExecutiveOverviewTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['executive-overview-bi'],
    queryFn: fetchExecutiveOverview,
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <KPICard title="Orders Processing" value={data?.ordersProcessing ?? 0} unit="Orders" scope="Commerce" />
      <KPICard title="Completed Deliveries" value={data?.completedDeliveries ?? 0} unit="Delivered" scope="Fulfillment" />
      <KPICard title="Deliveries In Transit" value={data?.deliveriesInTransit ?? 0} unit="Shipments" scope="Fulfillment" />
      <KPICard title="Awaiting Approval" value={data?.packagesAwaitingApproval ?? 0} unit="Packages" scope="Operations" />
      <KPICard title="Workflow Success Rate" value={`${Number(data?.workflowSuccessRate ?? 0).toFixed(1)}%`} unit="Rate" scope="Orchestration" />
      <KPICard title="Active Customers" value={data?.activeCustomers ?? 0} unit="Online" scope="Commerce" />
      <KPICard title="Active Workers" value={data?.activeWorkers ?? 0} unit="Nodes" scope="Infrastructure" />
      <KPICard title="Idle Workers" value={data?.idleWorkers ?? 0} unit="Nodes" scope="Infrastructure" />
    </div>
  );
}

function OrderFunnelTab() {
  const { data, isLoading } = useFunnelAnalytics();

  if (isLoading) return <LoadingState />;

  const steps = [
    { label: 'Orders Placed', value: data?.orders_placed ?? 0 },
    { label: 'Payments Successful', value: data?.payments_successful ?? 0 },
    { label: 'Items Picked', value: data?.picked ?? 0 },
    { label: 'Packages Packed', value: data?.packed ?? 0 },
    { label: 'Delivered', value: data?.delivered ?? 0 },
  ];

  const topCount = Math.max(1, ...steps.map(s => s.value));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {steps.map(step => (
          <KPICard key={step.label} title={step.label} value={step.value} unit="Count" scope="Funnel" />
        ))}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 space-y-4">
        <h3 className="font-bold text-slate-200">End-to-End Conversion & Fulfillment Pipeline</h3>
        {steps.map(step => (
          <div key={step.label} className="space-y-1">
            <div className="flex justify-between text-xs text-slate-400">
              <span>{step.label}</span>
              <span className="font-mono text-slate-200">{step.value}</span>
            </div>
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.round((step.value / topCount) * 100))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WorkflowPerformanceTab() {
  const { data, isLoading } = useWorkflowAnalytics();
  const { data: slaData, isLoading: slaLoading } = useSlaAnalytics();

  if (isLoading || slaLoading) return <LoadingState />;

  const summary = data?.statusSummary || {};
  const totalExecutions = Object.values(summary).reduce((acc: number, v: any) => acc + Number(v || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KPICard title="Total Executions" value={totalExecutions} unit="Workflows" scope="Orchestration" />
        <KPICard title="Succeeded" value={summary.SUCCEEDED ?? 0} unit="Count" scope="Orchestration" />
        <KPICard title="Running" value={summary.RUNNING ?? 0} unit="Count" scope="Orchestration" />
        <KPICard
          title="Failed / Compensation"
          value={(summary.FAILED ?? 0) + (summary.COMPENSATION_REQUIRED ?? 0)}
          unit="Count"
          scope="Orchestration"
        />
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
        <h3 className="font-bold text-slate-200 mb-4">Workflow Latency & SLA Summary</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
            <div className="text-xs text-slate-400 uppercase">Median Latency (P50)</div>
            <div className="text-2xl font-mono text-emerald-400 mt-1">{Number(slaData?.p50 ?? 0).toFixed(2)}s</div>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
            <div className="text-xs text-slate-400 uppercase">Tail Latency (P90)</div>
            <div className="text-2xl font-mono text-amber-400 mt-1">{Number(slaData?.p90 ?? 0).toFixed(2)}s</div>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
            <div className="text-xs text-slate-400 uppercase">Active SLA Violations</div>
            <div className="text-2xl font-mono text-rose-400 mt-1">{slaData?.totalViolations ?? 0}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FulfillmentTab() {
  const { data, isLoading } = useFulfillmentAnalytics();

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data || []).map((stage: any, i: number) => {
          const avgMs = stage.avg_duration_seconds != null
            ? Math.round(Number(stage.avg_duration_seconds) * 1000)
            : Math.round(Number(stage.avg_duration_ms || 0));
          const title = (stage.task_key || stage.stage || 'Unknown Stage').replace(/_/g, ' ');
          return (
            <div key={i} className="bg-slate-800 border border-slate-700 rounded-lg p-5">
              <h3 className="font-bold text-slate-200 mb-4 capitalize">{title}</h3>
              <div className="flex justify-between items-end">
                <div>
                  <div className="text-xs text-slate-400 uppercase">Avg Processing Time</div>
                  <div className="text-2xl font-mono text-emerald-400 mt-1">{avgMs}ms</div>
                </div>
                {stage.volume !== undefined && (
                  <div className="text-right">
                    <div className="text-xs text-slate-400 uppercase">Volume</div>
                    <div className="text-xl font-mono text-slate-200">{stage.volume}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {(!data || data.length === 0) && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center text-slate-400">
          No fulfillment task durations recorded yet. Place an order to view stage timings.
        </div>
      )}
    </div>
  );
}

function WorkerQueueTab() {
  const { data: workers, isLoading: wLoading } = useWorkerAnalytics();
  const { data: queues, isLoading: qLoading } = useQueueAnalytics();

  if (wLoading || qLoading) return <LoadingState />;

  return (
    <div className="space-y-8">
      <div>
        <h3 className="font-bold text-slate-300 mb-4 flex items-center gap-2"><Server size={18} /> Worker Execution Telemetry</h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(workers || []).map((w: any, i: number) => (
            <div key={i} className="bg-slate-800 border border-slate-700 rounded-lg p-5">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold text-slate-200 truncate">{w.instance_name || w.worker_id || `Worker ${i + 1}`}</h4>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${w.status === 'ONLINE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-300'}`}>
                  {w.status || 'UNKNOWN'}
                </span>
              </div>
              <div className="flex justify-between mb-1">
                <span className="text-sm text-slate-400">Tasks Processed</span>
                <span className="font-mono text-emerald-400">{w.total_tasks ?? w.tasks_processed ?? 0}</span>
              </div>
              <div className="flex justify-between mb-1">
                <span className="text-sm text-slate-400">Failed Tasks</span>
                <span className="font-mono text-rose-400">{w.failed_tasks ?? w.error_count ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-slate-400">Avg Duration</span>
                <span className="font-mono text-cyan-400">{Number(w.avg_duration ?? 0).toFixed(2)}s</span>
              </div>
            </div>
          ))}
          {(!workers || workers.length === 0) && <div className="text-slate-500">No active worker telemetry available.</div>}
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-300 mb-4 flex items-center gap-2"><Activity size={18} /> RabbitMQ Queues</h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(queues || []).map((q: any, i: number) => (
            <div key={q.name || i} className="bg-slate-800 border border-slate-700 rounded-lg p-5">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-mono text-sm font-semibold text-slate-200 truncate">{q.name || q.queue_name}</h4>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-emerald-400 border border-slate-700">{q.state || 'running'}</span>
              </div>
              <div className="flex justify-between mb-1">
                <span className="text-sm text-slate-400">Queued Messages</span>
                <span className="font-mono text-amber-400">{q.messages ?? q.messages_ready ?? q.message_count ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-slate-400">Consumers</span>
                <span className="font-mono text-sky-400">{q.consumers ?? q.consumer_count ?? 0}</span>
              </div>
            </div>
          ))}
          {(!queues || queues.length === 0) && <div className="text-slate-500">No queue telemetry available.</div>}
        </div>
      </div>
    </div>
  );
}

function CapacityUsageTab() {
  const { data: cap, isLoading: cLoading } = useQuery({
    queryKey: ['analytics-capacity'],
    queryFn: fetchCapacityAnalytics,
    refetchInterval: 30000,
  });
  const { data: usage, isLoading: uLoading } = useQuery({
    queryKey: ['analytics-usage'],
    queryFn: fetchUsageAnalytics,
    refetchInterval: 30000,
  });

  if (cLoading || uLoading) return <LoadingState />;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <KPICard title="Online Workers" value={cap?.onlineWorkers ?? 0} unit="Nodes" scope="Capacity" />
      <KPICard title="Recommended Workers" value={cap?.recommendedWorkers ?? 0} unit={cap?.scaleAction || 'HOLD'} scope="Scaling" />
      <KPICard title="Tasks (Last Hour)" value={cap?.tasksLastHour ?? 0} unit="Tasks" scope="Throughput" />
      <KPICard title="API Calls (24h)" value={usage?.apiCalls?.total ?? 0} unit="Requests" scope="Gateway" />
      <KPICard title="Workflows (24h)" value={`${usage?.workflows?.succeeded ?? 0} / ${usage?.workflows?.total ?? 0}`} unit="Succeeded" scope="24h" />
      <KPICard title="Tasks Total (24h)" value={usage?.tasks?.total ?? 0} unit={`${usage?.tasks?.failed ?? 0} Failed`} scope="24h" />
    </div>
  );
}

function KPICard({ title, value, unit, scope }: { title: string; value: string | number; unit: string; scope: string }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-sm flex flex-col">
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex justify-between">
        <span>{title}</span>
        <span className="bg-slate-700/50 px-1.5 py-0.5 rounded text-[10px]">{scope}</span>
      </div>
      <div className="flex items-end gap-2 mt-auto">
        <span className="text-3xl font-black text-slate-100">{value}</span>
        <span className="text-sm text-slate-400 mb-1">{unit}</span>
      </div>
    </div>
  );
}

function LoadingState() {
  return <div className="p-8 text-center text-slate-400 font-medium">Loading analytics...</div>;
}
