import React, { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { acknowledgeIncident } from '../../api/observability';
import { useAllAlerts } from '../../api/hooks/useObservability';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { ShieldAlert, AlertTriangle, AlertCircle, Info, Activity, Clock, User, ArrowRight } from 'lucide-react';

export function IncidentCenterPage() {
  const queryClient = useQueryClient();
  const { recentEvents } = useGlobalEventsContext();

  const { data: alertsData, isLoading } = useAllAlerts(0, 100);
  const incidents = alertsData?.items || [];

  const ackMutation = useMutation({
    mutationFn: (id: string) => acknowledgeIncident(id, 'admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['observability-all-alerts'] });
    }
  });

  useEffect(() => {
    if (!recentEvents || recentEvents.length === 0) return;
    const latestEvent = recentEvents[recentEvents.length - 1];
    if (latestEvent.eventType === 'SERVICE_HEALTH_CHANGED' || latestEvent.eventType.startsWith('WORKFLOW_')) {
      queryClient.invalidateQueries({ queryKey: ['observability-all-alerts'] });
    }
  }, [recentEvents, queryClient]);

  const getSeverityIcon = (severity: string) => {
    switch(severity) {
      case 'CRITICAL': return <ShieldAlert className="text-red-500" />;
      case 'HIGH': return <AlertTriangle className="text-orange-500" />;
      case 'MEDIUM': return <AlertCircle className="text-amber-500" />;
      case 'LOW': return <Info className="text-blue-500" />;
      default: return <Activity className="text-slate-500" />;
    }
  };

  const getSeverityBg = (severity: string) => {
    switch(severity) {
      case 'CRITICAL': return 'bg-red-500/10 border-red-500/30';
      case 'HIGH': return 'bg-orange-500/10 border-orange-500/30';
      case 'MEDIUM': return 'bg-amber-500/10 border-amber-500/30';
      case 'LOW': return 'bg-blue-500/10 border-blue-500/30';
      default: return 'bg-slate-500/10 border-slate-500/30';
    }
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <ShieldAlert className="text-red-500" size={28} />
        <h1 className="text-2xl font-bold">Incident Command Center</h1>
        <div className="ml-auto flex items-center gap-2 text-sm text-slate-400">
          <Activity size={16} className="text-emerald-400" /> Real-time monitoring active
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col justify-center items-center shadow-lg">
          <div className="text-4xl font-bold text-red-500 mb-1">{incidents.filter(i => i.severity === 'CRITICAL' && i.status !== 'RESOLVED').length}</div>
          <div className="text-sm font-medium text-slate-400">Critical Active</div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col justify-center items-center shadow-lg">
          <div className="text-4xl font-bold text-orange-500 mb-1">{incidents.filter(i => i.severity === 'HIGH' && i.status !== 'RESOLVED').length}</div>
          <div className="text-sm font-medium text-slate-400">High Active</div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col justify-center items-center shadow-lg">
          <div className="text-4xl font-bold text-amber-500 mb-1">{incidents.filter(i => i.status === 'OPEN').length}</div>
          <div className="text-sm font-medium text-slate-400">Unacknowledged</div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col justify-center items-center shadow-lg">
          <div className="text-4xl font-bold text-emerald-500 mb-1">{incidents.filter(i => i.status === 'RESOLVED').length}</div>
          <div className="text-sm font-medium text-slate-400">Resolved Total</div>
        </div>
      </div>

      <div className="flex-1 bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-700 bg-slate-900 flex justify-between items-center">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            Incident Stream
          </h2>
        </div>
        
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {isLoading ? (
            <div className="text-center text-slate-400 py-10">Loading incidents...</div>
          ) : incidents.length === 0 ? (
            <div className="text-center text-slate-400 py-10">No incidents recorded.</div>
          ) : (
            incidents.map((incident: any) => (
              <div key={incident.id} className={`border rounded-lg p-4 transition-all hover:shadow-md ${getSeverityBg(incident.severity)}`}>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    {getSeverityIcon(incident.severity)}
                    <div>
                      <h3 className="font-bold text-lg text-slate-100">{incident.title}</h3>
                      <div className="text-xs text-slate-400 font-mono mt-0.5">ID: {incident.id} • Source: {incident.source}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded font-bold ${incident.status === 'OPEN' ? 'bg-red-500/20 text-red-400' : incident.status === 'ACKNOWLEDGED' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                      {incident.status}
                    </span>
                    <span className="bg-slate-800 border border-slate-700 text-xs px-2 py-1 rounded font-medium text-slate-300">
                      Escalation Lvl {incident.escalationLevel}
                    </span>
                  </div>
                </div>
                
                <p className="text-sm text-slate-300 mb-4">{incident.description}</p>
                
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400 mb-4 bg-slate-900/50 p-3 rounded-lg border border-slate-700/50">
                  <div className="flex items-center gap-1"><Clock size={14} /> Created: {new Date(incident.createdAt).toLocaleString()}</div>
                  <div className="flex items-center gap-1"><Clock size={14} /> Updated: {new Date(incident.updatedAt).toLocaleString()}</div>
                  {incident.assignedTo && <div className="flex items-center gap-1"><User size={14} /> Owner: {incident.assignedTo}</div>}
                  {incident.traceId && <div className="flex items-center gap-1">Trace: <span className="font-mono text-blue-400">{incident.traceId}</span></div>}
                  {incident.correlationId && <div className="flex items-center gap-1">Correlation: <span className="font-mono text-emerald-400">{incident.correlationId}</span></div>}
                </div>
                
                <div className="flex justify-end gap-3">
                  {incident.status === 'OPEN' && (
                    <button 
                      onClick={() => ackMutation.mutate(incident.id)}
                      disabled={ackMutation.isPending}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-1.5 px-4 rounded transition-colors disabled:opacity-50"
                    >
                      {ackMutation.isPending ? 'Acknowledging...' : 'Acknowledge'}
                    </button>
                  )}
                  <a href={`/observability/incidents/${incident.id}`} className="bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white text-sm font-medium py-1.5 px-4 rounded transition-colors flex items-center gap-1">
                    Investigate <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
