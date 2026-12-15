import React from 'react';
import type { PlatformAlert } from '../../api/analytics';
import { AlertTriangle, Server, Share2, ShoppingCart, ArrowDown, Activity } from 'lucide-react';
import { Link } from 'react-router-dom';

interface OperationalCorrelationViewProps {
  alert: PlatformAlert;
}

export function OperationalCorrelationView({ alert }: OperationalCorrelationViewProps) {
  
  // Construct the chain dynamically based on available IDs.
  // Order: Alert -> Service/Worker -> Workflow -> Order
  
  const nodes = [];

  // 1. Alert Node (Always present)
  nodes.push({
    id: alert.id,
    type: 'alert',
    label: 'Alert: ' + alert.title,
    icon: <AlertTriangle size={18} className="text-rose-400" />,
    link: null
  });

  // 2. Worker/Service Node (If assignedTo or source is WORKER)
  if (alert.assignedTo || alert.source === 'WORKER') {
    nodes.push({
      id: alert.assignedTo || 'Unknown Worker',
      type: 'worker',
      label: 'Worker Node',
      sublabel: alert.assignedTo || 'Unassigned',
      icon: <Server size={18} className="text-blue-400" />,
      link: '/infrastructure/workers'
    });
  }

  // 3. Workflow Node (If traceId exists)
  if (alert.traceId) {
    nodes.push({
      id: alert.traceId,
      type: 'workflow',
      label: 'Workflow Execution',
      sublabel: alert.traceId,
      icon: <Share2 size={18} className="text-indigo-400" />,
      link: `/orchestration/workflows/${alert.traceId}`
    });
  }

  // 4. Order Node (If correlationId exists)
  if (alert.correlationId) {
    nodes.push({
      id: alert.correlationId,
      type: 'order',
      label: 'Customer Order',
      sublabel: alert.correlationId,
      icon: <ShoppingCart size={18} className="text-emerald-400" />,
      link: `/orders/${alert.correlationId}`
    });
  }
  
  // 5. Related Resource Node (If generic relatedResourceId exists and isn't caught above)
  if (alert.relatedResourceId && alert.relatedResourceId !== alert.traceId && alert.relatedResourceId !== alert.correlationId) {
    nodes.push({
      id: alert.relatedResourceId,
      type: 'resource',
      label: 'Related Resource',
      sublabel: alert.relatedResourceId,
      icon: <Activity size={18} className="text-amber-400" />,
      link: null
    });
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg w-full">
      <h4 className="font-bold text-slate-300 mb-4 flex items-center gap-2">
        <Activity size={16} /> Operational Correlation Chain
      </h4>
      <div className="flex flex-col items-center">
        {nodes.map((node, index) => (
          <React.Fragment key={`${node.type}-${node.id}`}>
            {/* Node Card */}
            <div className={`w-full max-w-sm bg-slate-900 border border-slate-700 rounded-lg p-3 shadow flex items-center gap-4 transition-colors ${node.link ? 'hover:border-indigo-500/50 cursor-pointer' : ''}`}>
              <div className="bg-slate-800 p-2 rounded-full border border-slate-700 shadow-inner">
                {node.icon}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="text-sm font-bold text-slate-200">{node.label}</div>
                {node.sublabel && (
                  <div className="text-xs text-slate-500 font-mono truncate">{node.sublabel}</div>
                )}
              </div>
              {node.link && (
                <Link to={node.link} className="text-xs text-indigo-400 hover:text-indigo-300 px-2 py-1 bg-indigo-500/10 rounded">
                  View
                </Link>
              )}
            </div>

            {/* Edge */}
            {index < nodes.length - 1 && (
              <div className="flex flex-col items-center my-2 text-slate-600">
                <div className="w-[1px] h-4 bg-slate-600"></div>
                <ArrowDown size={14} className="my-[-2px]" />
                <div className="w-[1px] h-4 bg-slate-600"></div>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
