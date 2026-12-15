import React from 'react';
import { safeFormatDate } from '../../utils/formatters';
import { AlertCircle, CheckCircle2, ShieldAlert, FileText, ChevronRight } from 'lucide-react';
import type { AuditEvent } from '../../api/audit';

interface AuditEventTableProps {
  events: AuditEvent[];
  isLoading: boolean;
  onSelectEvent: (event: AuditEvent) => void;
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
}

export const AuditEventTable: React.FC<AuditEventTableProps> = ({ 
  events, 
  isLoading, 
  onSelectEvent,
  page,
  totalPages,
  onPageChange
}) => {
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64 border border-zinc-800 rounded-lg bg-zinc-900/30">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col justify-center items-center h-64 border border-zinc-800 rounded-lg bg-zinc-900/30 text-zinc-400">
        <FileText size={32} className="mb-2 opacity-50" />
        <p>No audit events found matching criteria</p>
      </div>
    );
  }

  const renderOutcomeIcon = (outcome: string) => {
    switch (outcome?.toUpperCase()) {
      case 'SUCCESS':
      case 'ALLOWED':
        return <CheckCircle2 size={16} className="text-emerald-400" />;
      case 'FAILURE':
      case 'DENIED':
        return <AlertCircle size={16} className="text-rose-400" />;
      default:
        return <ShieldAlert size={16} className="text-zinc-400" />;
    }
  };

  return (
    <div className="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/30">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-zinc-800/50 text-zinc-400 uppercase text-xs">
            <tr>
              <th className="px-4 py-3 font-medium">Timestamp</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Resource</th>
              <th className="px-4 py-3 font-medium">Outcome</th>
              <th className="px-4 py-3 font-medium text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {events.map((event) => (
              <tr 
                key={event.id} 
                className="hover:bg-zinc-800/50 transition-colors cursor-pointer group"
                onClick={() => onSelectEvent(event)}
              >
                <td className="px-4 py-3 text-zinc-300">
                  {safeFormatDate(event.createdAt, 'MMM d, HH:mm:ss')}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-indigo-300">{event.actorSubject}</span>
                    <span className="text-xs text-zinc-500 font-mono">{event.ipAddress || 'unknown-ip'}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-zinc-200">
                  <span className="px-2 py-1 bg-zinc-800 rounded text-xs border border-zinc-700">
                    {event.action}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-zinc-300">{event.entityType}</span>
                    <span className="text-xs text-zinc-500 truncate max-w-[150px]" title={event.entityId}>
                      {event.entityId}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center space-x-2">
                    {renderOutcomeIcon(event.outcome)}
                    <span className="capitalize">{event.outcome?.toLowerCase()}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <ChevronRight size={18} className="inline-block text-zinc-500 group-hover:text-zinc-300 transition-colors" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-4 py-3 bg-zinc-800/30 border-t border-zinc-800">
        <span className="text-sm text-zinc-400">
          Page {page + 1} of {Math.max(1, totalPages)}
        </span>
        <div className="flex space-x-2">
          <button
            onClick={() => onPageChange(Math.max(0, page - 1))}
            disabled={page === 0}
            className="px-3 py-1 bg-zinc-800 text-zinc-300 rounded hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            Prev
          </button>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages - 1}
            className="px-3 py-1 bg-zinc-800 text-zinc-300 rounded hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
