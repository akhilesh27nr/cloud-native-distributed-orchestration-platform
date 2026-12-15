import React, { useState } from 'react';
import { 
  Webhook, ServerCog, Activity, ShieldAlert, Zap, Network, 
  RotateCcw, History, Share2
} from 'lucide-react';

type TabType = 'integrations' | 'subscriptions' | 'delivery' | 'health' | 'traceability' | 'retry';

export function IntegrationCenterPage() {
  const [activeTab, setActiveTab] = useState<TabType>('integrations');

  const TABS: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'integrations', label: 'External Integrations', icon: <ServerCog size={16} /> },
    { id: 'subscriptions', label: 'Webhook Subscriptions', icon: <Webhook size={16} /> },
    { id: 'delivery', label: 'Delivery History', icon: <History size={16} /> },
    { id: 'health', label: 'Integration Health', icon: <Activity size={16} /> },
    { id: 'traceability', label: 'Event Trace', icon: <Share2 size={16} /> },
    { id: 'retry', label: 'Retry Controls', icon: <RotateCcw size={16} /> }
  ];

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Network className="text-blue-500" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Integration & Webhook Center</h1>
          <p className="text-sm text-slate-400">Manage external system connections and webhook event deliveries.</p>
        </div>
      </div>

      <div className="flex border-b border-slate-700 overflow-x-auto shrink-0">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
              activeTab === t.id 
                ? 'border-blue-500 text-blue-400' 
                : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        {activeTab === 'integrations' && (
          <MissingContractBanner 
            title="Integrations Inventory Unavailable"
            reason="The backend exposes NO API endpoints to list configured integrations, connectors, external systems, or providers. Fabricating fake UI elements for non-existent external systems is strictly prohibited."
          />
        )}
        {activeTab === 'subscriptions' && (
          <MissingContractBanner 
            title="Webhook Subscriptions Unavailable"
            reason="The backend exposes NO API endpoints to view webhook subscriptions, destinations, or event routing scopes. We cannot invent destinations or event types (like order.created) locally."
          />
        )}
        {activeTab === 'delivery' && (
          <MissingContractBanner 
            title="Webhook Delivery History Unavailable"
            reason="The backend exposes NO API endpoints for tracking webhook deliveries. We cannot invent delivery attempt records, mock HTTP responses, or simulate delivery statuses."
          />
        )}
        {activeTab === 'health' && (
          <MissingContractBanner 
            title="Integration Health Unavailable"
            reason="The backend exposes NO API endpoints or metrics regarding the health, availability, latency, or error rates of integrations. Calculating a fake 'health score' on the frontend is strictly prohibited."
          />
        )}
        {activeTab === 'traceability' && (
          <MissingContractBanner 
            title="External System Trace Unavailable"
            reason="The backend does not expose correlation IDs linking specific business events (Order ID/Workflow ID) to webhook deliveries. We cannot infer routing relationships based on timestamps."
          />
        )}
        {activeTab === 'retry' && (
          <MissingContractBanner 
            title="Webhook Retry Controls Unavailable"
            reason="No mutation endpoints exist to trigger a retry for a failed webhook delivery. Faking a retry attempt by merely reloading a page is strictly prohibited."
          />
        )}
      </div>
    </div>
  );
}

// ─── UTILITIES ────────────────────────────────────────────────────────

function MissingContractBanner({ title, reason }: { title: string, reason: string }) {
  return (
    <div className="bg-blue-950/20 border border-blue-900/50 rounded-xl p-6 flex items-start gap-4 max-w-4xl">
      <Zap className="text-blue-500 shrink-0 mt-1" size={28} />
      <div>
        <h3 className="text-lg font-bold text-blue-500 mb-2">{title}</h3>
        <p className="text-sm text-blue-200/70 leading-relaxed">{reason}</p>
        <p className="mt-4 text-xs font-mono text-blue-500/50 uppercase tracking-widest">Enforcing State Authority</p>
      </div>
    </div>
  );
}
