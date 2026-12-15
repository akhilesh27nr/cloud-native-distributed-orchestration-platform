import React from 'react';
import type { PlatformAlert } from '../../api/analytics';
import { ShieldAlert, AlertTriangle, Info, Clock, CheckCircle, X, Hash, Activity, FileText } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateAlertStatus } from '../../api/analytics';
import { OperationalCorrelationView } from './OperationalCorrelationView';

interface AlertDetailViewProps {
  alert: PlatformAlert | null;
  onClose: () => void;
}

export function AlertDetailView({ alert, onClose }: AlertDetailViewProps) {
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateAlertStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      // The parent will receive new data, but we can optimistically close or let it update
    }
  });

  if (!alert) return null;

  const isCritical = alert.severity === 'CRITICAL';
  const isWarning = alert.severity === 'HIGH' || alert.severity === 'MEDIUM';
  const Icon = isCritical ? ShieldAlert : (isWarning ? AlertTriangle : Info);
  const colorClass = isCritical ? 'text-rose-400' : (isWarning ? 'text-amber-400' : 'text-cyan-400');
  const bgClass = isCritical ? 'bg-rose-950/20 border-rose-500/30' : (isWarning ? 'bg-amber-950/20 border-amber-500/30' : 'bg-slate-800 border-slate-700');

  return (
    <div className="absolute inset-y-0 right-0 w-[400px] bg-slate-900 border-l border-slate-700 shadow-2xl flex flex-col z-20 transform transition-transform overflow-y-auto">
      <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-800">
        <h2 className="font-bold text-lg text-slate-200 flex items-center gap-2">
          <Icon className={colorClass} size={20} /> Alert Details
        </h2>
        <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="p-6 flex-1 flex flex-col gap-6">
        <div className={`p-4 rounded-xl border ${bgClass}`}>
          <div className="flex justify-between items-start mb-2">
            <h3 className="font-bold text-slate-200 text-lg">{alert.title}</h3>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${colorClass} bg-slate-900/50`}>
              {alert.severity}
            </span>
          </div>
          <p className="text-sm text-slate-400 mb-4">{alert.description}</p>
          
          {alert.suggestedAction && (
            <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-700 text-sm text-slate-300">
              <strong className="block text-slate-500 mb-1">Suggested Action:</strong>
              {alert.suggestedAction}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
            <div className="text-slate-500 text-xs mb-1">Status</div>
            <div className={`font-bold ${
              alert.status === 'OPEN' ? 'text-rose-400' :
              alert.status === 'ACKNOWLEDGED' ? 'text-blue-400' : 'text-emerald-400'
            }`}>
              {alert.status}
            </div>
          </div>
          <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
            <div className="text-slate-500 text-xs mb-1">Source</div>
            <div className="font-bold text-slate-300">{alert.source}</div>
          </div>
          <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
            <div className="text-slate-500 text-xs mb-1">Escalation Lvl</div>
            <div className="font-bold text-slate-300">Level {alert.escalationLevel || 0}</div>
          </div>
          <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
            <div className="text-slate-500 text-xs mb-1">Created</div>
            <div className="font-bold text-slate-300 flex items-center gap-1">
              <Clock size={12} /> {new Date(alert.createdAt).toLocaleTimeString()}
            </div>
          </div>
        </div>

        {(alert.traceId || alert.correlationId || alert.relatedResourceId) && (
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h4 className="font-bold text-slate-300 mb-3 flex items-center gap-2">
              <Activity size={16} /> Correlation Identifiers
            </h4>
            <div className="space-y-3 text-sm font-mono">
              {alert.traceId && (
                <div>
                  <span className="text-slate-500 text-xs block mb-0.5">Trace ID</span>
                  <span className="text-blue-400 break-all">{alert.traceId}</span>
                </div>
              )}
              {alert.correlationId && (
                <div>
                  <span className="text-slate-500 text-xs block mb-0.5">Correlation ID</span>
                  <span className="text-emerald-400 break-all">{alert.correlationId}</span>
                </div>
              )}
              {alert.relatedResourceId && (
                <div>
                  <span className="text-slate-500 text-xs block mb-0.5">Related Resource</span>
                  <span className="text-indigo-400 break-all">{alert.relatedResourceId}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* New Correlation View Injection */}
        {(alert.traceId || alert.correlationId || alert.assignedTo || alert.source === 'WORKER') && (
          <div className="mt-2">
            <OperationalCorrelationView alert={alert} />
          </div>
        )}

        {alert.errorDetails && (
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h4 className="font-bold text-slate-300 mb-3 flex items-center gap-2">
              <FileText size={16} /> Error Details
            </h4>
            <pre className="bg-slate-900 text-rose-400 p-3 rounded border border-rose-500/20 text-xs overflow-x-auto whitespace-pre-wrap">
              {alert.errorDetails}
            </pre>
          </div>
        )}

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 text-xs text-slate-500 font-mono flex items-center gap-2">
          <Hash size={14} /> ID: {alert.id}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700 bg-slate-800 flex gap-3 mt-auto sticky bottom-0">
        {alert.status === 'OPEN' && (
          <button
            disabled={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ id: alert.id, status: 'ACKNOWLEDGED' })}
            className="flex-1 px-4 py-2 text-sm font-bold rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 transition-colors disabled:opacity-50"
          >
            Acknowledge
          </button>
        )}
        {(alert.status === 'OPEN' || alert.status === 'ACKNOWLEDGED') && (
          <button
            disabled={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ id: alert.id, status: 'RESOLVED' })}
            className="flex-1 px-4 py-2 text-sm font-bold rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <CheckCircle size={16} /> Resolve
          </button>
        )}
        {alert.status === 'RESOLVED' && (
          <div className="flex-1 px-4 py-2 text-sm font-bold rounded bg-slate-700 text-slate-400 flex items-center justify-center gap-1 border border-slate-600">
            <CheckCircle size={16} /> Already Resolved
          </div>
        )}
      </div>
    </div>
  );
}
