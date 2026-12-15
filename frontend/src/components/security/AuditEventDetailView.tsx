import React, { useMemo } from 'react';
import { safeFormatDate } from '../../utils/formatters';
import { X, Shield, Clock, Server, MonitorSmartphone, Activity, Box, Terminal } from 'lucide-react';
import type { AuditEvent } from '../../api/audit';

interface AuditEventDetailViewProps {
  event: AuditEvent;
  onClose: () => void;
}

const SENSITIVE_KEYS = ['password', 'token', 'secret', 'authorization', 'cookie', 'credential', 'key'];

export const AuditEventDetailView: React.FC<AuditEventDetailViewProps> = ({ event, onClose }) => {
  const safeMetadata = useMemo(() => {
    try {
      if (!event.details) return {};
      const parsed = JSON.parse(event.details);
      
      const sanitize = (obj: any): any => {
        if (!obj || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(sanitize);
        
        const safe: any = {};
        for (const [k, v] of Object.entries(obj)) {
          if (SENSITIVE_KEYS.some(sk => k.toLowerCase().includes(sk))) {
            safe[k] = '[REDACTED]';
          } else {
            safe[k] = typeof v === 'object' ? sanitize(v) : v;
          }
        }
        return safe;
      };

      return sanitize(parsed);
    } catch (e) {
      return { rawDetails: event.details };
    }
  }, [event.details]);

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-md bg-zinc-900 border-l border-zinc-800 shadow-2xl z-50 flex flex-col transform transition-transform duration-300">
      <div className="flex items-center justify-between p-4 border-b border-zinc-800">
        <h2 className="text-lg font-semibold flex items-center space-x-2">
          <Shield className="text-indigo-400" size={20} />
          <span>Audit Event Details</span>
        </h2>
        <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-lg">
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Event Action</p>
              <p className="text-lg font-mono text-zinc-200">{event.action}</p>
            </div>
            <span className={`px-2 py-1 rounded text-xs font-medium ${
              event.outcome === 'SUCCESS' || event.outcome === 'ALLOWED' 
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
            }`}>
              {event.outcome}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-zinc-500 mb-1 flex items-center space-x-1">
                <Clock size={14} /> <span>Timestamp</span>
              </p>
              <p className="text-zinc-300">{safeFormatDate(event.createdAt, 'yyyy-MM-dd HH:mm:ss.SSS')}</p>
            </div>
            <div>
              <p className="text-zinc-500 mb-1 flex items-center space-x-1">
                <MonitorSmartphone size={14} /> <span>IP Address</span>
              </p>
              <p className="text-zinc-300 font-mono">{event.ipAddress || 'N/A'}</p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider flex items-center space-x-2">
            <Activity size={16} /> <span>Actor & Resource</span>
          </h3>
          <div className="bg-zinc-800/30 border border-zinc-800 rounded-lg divide-y divide-zinc-800/50">
            <div className="p-3">
              <p className="text-xs text-zinc-500 mb-1">Actor Subject</p>
              <p className="text-sm text-zinc-300">{event.actorSubject}</p>
            </div>
            <div className="p-3">
              <p className="text-xs text-zinc-500 mb-1">Resource Type</p>
              <p className="text-sm text-zinc-300">{event.entityType}</p>
            </div>
            <div className="p-3">
              <p className="text-xs text-zinc-500 mb-1">Resource ID</p>
              <p className="text-sm text-zinc-300 font-mono break-all">{event.entityId}</p>
            </div>
          </div>
        </div>

        {event.correlationId && (
          <div>
            <h3 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider flex items-center space-x-2">
              <Server size={16} /> <span>Tracing</span>
            </h3>
            <div className="bg-zinc-800/30 border border-zinc-800 rounded-lg p-3">
              <p className="text-xs text-zinc-500 mb-1">Correlation ID</p>
              <p className="text-sm text-indigo-400 font-mono break-all cursor-pointer hover:underline">
                {event.correlationId}
              </p>
            </div>
          </div>
        )}

        <div>
          <h3 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider flex items-center space-x-2">
            <Box size={16} /> <span>Event Metadata</span>
          </h3>
          <div className="bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
            <div className="bg-zinc-900 border-b border-zinc-800 px-3 py-2 flex items-center space-x-2">
              <Terminal size={14} className="text-zinc-500" />
              <span className="text-xs text-zinc-400 font-mono">payload.json (Sanitized)</span>
            </div>
            <div className="p-3 overflow-x-auto">
              <pre className="text-xs text-zinc-300 font-mono">
                {JSON.stringify(safeMetadata, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
