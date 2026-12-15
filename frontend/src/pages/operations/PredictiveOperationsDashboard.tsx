import React, { useState } from 'react';
import { 
  LineChart, BrainCircuit, Activity, Box, Server, AlertCircle, ShoppingCart, 
  BarChart3, RefreshCw, XCircle, Clock, Zap, Target
} from 'lucide-react';
import { 
  useWorkflowAnalytics, 
  useFunnelAnalytics, 
  useWorkerAnalytics, 
  useQueueAnalytics
} from '../../api/hooks/useAnalytics';

export function PredictiveOperationsDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [lastRefreshed] = useState(new Date().toLocaleTimeString());

  const TABS = [
    { id: 'overview', label: 'Forecasting Overview', icon: <BrainCircuit size={16} /> },
    { id: 'demand', label: 'Demand Forecast', icon: <ShoppingCart size={16} /> },
    { id: 'capacity', label: 'Capacity Forecast', icon: <Server size={16} /> },
    { id: 'queues', label: 'Queue Backlog', icon: <Clock size={16} /> },
    { id: 'anomalies', label: 'Anomalies', icon: <Activity size={16} /> },
    { id: 'alerts', label: 'Predictive Alerts', icon: <AlertCircle size={16} /> },
    { id: 'trends', label: 'Trend Detection', icon: <TrendingUpIcon size={16} /> },
    { id: 'drilldown', label: 'Drill-Down', icon: <Target size={16} /> },
  ];

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <BrainCircuit className="text-indigo-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Predictive Operations</h1>
            <p className="text-sm text-slate-400">Forecasting, capacity planning, and anomaly detection layer</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-400 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg">
          <RefreshCw size={14} className="text-slate-500" />
          Last Check: {lastRefreshed}
        </div>
      </div>

      <div className="flex border-b border-slate-700 overflow-x-auto custom-scrollbar shrink-0">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
              activeTab === tab.id 
                ? 'border-indigo-500 text-indigo-400' 
                : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        {activeTab === 'overview' && <ForecastingOverviewTab />}
        {activeTab === 'demand' && <DemandForecastTab />}
        {activeTab === 'capacity' && <CapacityForecastTab />}
        {activeTab === 'queues' && <QueueBacklogForecastTab />}
        {activeTab === 'anomalies' && <AnomalyDetectionTab />}
        {activeTab === 'alerts' && <PredictiveAlertsTab />}
        {activeTab === 'trends' && <TrendDetectionTab />}
        {activeTab === 'drilldown' && <DrillDownTab />}
      </div>
    </div>
  );
}

// ─── TABS IMPLEMENTATION ───────────────────────────────────────────────

function ForecastingOverviewTab() {
  const { data: workflows, isLoading } = useWorkflowAnalytics();
  
  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ObservationCard title="Observed Total Executions" value={workflows?.total_executions ?? 0} />
        <ObservationCard title="Observed Running Executions" value={workflows?.running_executions ?? 0} />
      </div>
      <MissingContractBanner 
        title="Prediction Unavailable" 
        reason="The backend exposes historical workflow execution data but does not provide an authoritative forecast API, confidence intervals, or a forecast window for expected future volume. Fabricating ML predictions in the browser is strictly prohibited." 
      />
    </div>
  );
}

function DemandForecastTab() {
  const { data, isLoading } = useFunnelAnalytics();

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ObservationCard title="Observed Checkouts" value={data?.checkout_initiated ?? 0} />
        <ObservationCard title="Observed Payments" value={data?.payment_processed ?? 0} />
        <ObservationCard title="Observed Orders" value={data?.order_completed ?? 0} />
      </div>
      <MissingContractBanner 
        title="Demand Forecast Unavailable" 
        reason="No order demand forecasting view can be generated. The backend provides raw funnel counts but lacks an authoritative demand forecasting model, predicted values, or forecast horizons (e.g., next hour, next day, next month)." 
      />
    </div>
  );
}

function CapacityForecastTab() {
  const { data: workers, isLoading } = useWorkerAnalytics();

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h3 className="font-bold text-slate-300">Observed Worker Capacity</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(workers || []).slice(0, 6).map((w: any, i: number) => (
          <div key={i} className="bg-slate-800 border border-slate-700 rounded-lg p-5">
            <h4 className="font-semibold text-slate-200 mb-2 truncate" title={w.worker_id}>{w.worker_id}</h4>
            <div className="flex justify-between">
              <span className="text-sm text-slate-400">Processed</span>
              <span className="font-mono text-emerald-400">{w.tasks_processed ?? 0}</span>
            </div>
          </div>
        ))}
      </div>
      <MissingContractBanner 
        title="Capacity Forecast Unavailable" 
        reason="No authoritative capacity prediction model exists. The backend provides current worker state, but projecting future worker capacity shortages, future compute capacity exhaustion, or future utilization demands without an explicit backend capacity model is not allowed." 
      />
    </div>
  );
}

function QueueBacklogForecastTab() {
  const { data: queues, isLoading } = useQueueAnalytics();

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h3 className="font-bold text-slate-300">Observed Queue Status</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(queues || []).map((q: any, i: number) => (
          <div key={i} className="bg-slate-800 border border-slate-700 rounded-lg p-5">
            <h4 className="font-semibold text-slate-200 mb-2">{q.queue_name}</h4>
            <div className="flex justify-between">
              <span className="text-sm text-slate-400">Current Backlog</span>
              <span className="font-mono text-amber-400">{q.message_count ?? 0}</span>
            </div>
          </div>
        ))}
      </div>
      <MissingContractBanner 
        title="Queue Forecast Unavailable" 
        reason="Predicting queue backlog growth or consumer capacity bottlenecks is unsupported. The backend only exposes current backlog and consumer counts, with no forecasting data. We cannot extend past data points mathematically in the browser." 
      />
    </div>
  );
}

function AnomalyDetectionTab() {
  return (
    <div className="space-y-6">
      <MissingContractBanner 
        title="Anomaly Detection Unavailable" 
        reason="No statistical anomaly information exists. The backend does not expose anomaly signals, anomaly IDs, baseline expected values, deviation values, or anomaly confidence scores. High observed values are explicitly not to be labeled as 'anomalous' without an authoritative statistical signal." 
      />
    </div>
  );
}

function PredictiveAlertsTab() {
  return (
    <div className="space-y-6">
      <MissingContractBanner 
        title="Predictive Alerts Unavailable" 
        reason="The backend alert schema only exposes observed threshold alerts (e.g., CPU > 90%). There are no explicitly classified predictive alerts for projected capacity exhaustion, projected queue overflows, or predicted SLA breaches." 
      />
    </div>
  );
}

function TrendDetectionTab() {
  return (
    <div className="space-y-6">
      <MissingContractBanner 
        title="Trend Analysis Unavailable" 
        reason="The backend provides raw time-series observations but does not provide trend metadata (e.g., trend direction, magnitude, deterministic trend baselines). We are strictly forbidden from labeling simple line chart slopes as authoritative 'trends' or inferring causality (e.g. 'Increased queue depth means worker capacity is insufficient')." 
      />
    </div>
  );
}

function DrillDownTab() {
  return (
    <div className="space-y-6">
      <MissingContractBanner 
        title="Predictive Drill-Down Unavailable" 
        reason="Predictive root-cause navigation (Prediction → Metric → Resource → Execution → Customer Impact) is unsupported because the root predictive signals do not exist. Attempting to infer customer impact directly from raw infrastructure metrics without an explicit backend relationship mapping is prohibited." 
      />
    </div>
  );
}

// ─── UTILITIES ────────────────────────────────────────────────────────

function ObservationCard({ title, value }: { title: string, value: string | number }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-sm flex flex-col opacity-80">
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
        <span>{title}</span>
      </div>
      <div className="flex items-end gap-2 mt-auto">
        <span className="text-3xl font-black text-slate-300">{value}</span>
      </div>
    </div>
  );
}

function MissingContractBanner({ title, reason }: { title: string, reason: string }) {
  return (
    <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-5 flex items-start gap-4">
      <BrainCircuit className="text-indigo-400 shrink-0 mt-0.5" size={24} />
      <div>
        <h3 className="font-bold text-indigo-400 mb-1">{title}</h3>
        <p className="text-sm text-indigo-200/70 leading-relaxed max-w-3xl">{reason}</p>
      </div>
    </div>
  );
}

function LoadingState() {
  return <div className="p-8 text-center text-slate-500 font-medium">Fetching observed data...</div>;
}

function TrendingUpIcon({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}
