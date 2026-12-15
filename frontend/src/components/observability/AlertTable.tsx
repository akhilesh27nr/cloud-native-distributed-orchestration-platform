import React from 'react';
import type { PlatformAlert } from '../../api/analytics';
import { ShieldAlert, AlertTriangle, Info, Clock, CheckCircle } from 'lucide-react';
import { TableEmptyState } from '../layout/TableEmptyState';

interface AlertTableProps {
  alerts: PlatformAlert[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onSelectAlert: (alert: PlatformAlert) => void;
}

export function AlertTable({ alerts, isLoading, page, totalPages, onPageChange, onSelectAlert }: AlertTableProps) {
  const getSeverityIcon = (severity: string) => {
    switch(severity) {
      case 'CRITICAL': return <ShieldAlert className="text-rose-400" size={16} />;
      case 'HIGH': return <AlertTriangle className="text-amber-400" size={16} />;
      case 'MEDIUM': return <AlertTriangle className="text-blue-400" size={16} />;
      case 'LOW': return <Info className="text-slate-400" size={16} />;
      default: return <Info className="text-slate-400" size={16} />;
    }
  };

  const getSeverityClass = (severity: string) => {
    switch(severity) {
      case 'CRITICAL': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'HIGH': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'MEDIUM': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'LOW': return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  const getStatusClass = (status: string) => {
    switch(status) {
      case 'OPEN': return 'text-rose-400';
      case 'ACKNOWLEDGED': return 'text-blue-400';
      case 'RESOLVED': return 'text-emerald-400';
      default: return 'text-slate-400';
    }
  };

  if (isLoading && alerts.length === 0) {
    return <div className="p-8 text-center text-slate-400 border border-slate-700 bg-slate-800 rounded-xl">Loading alerts...</div>;
  }

  if (alerts.length === 0) {
    return <TableEmptyState icon={ShieldAlert} title="No Alerts" message="System is operating normally." />;
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden shadow-lg flex flex-col h-full">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="text-xs uppercase bg-slate-900/50 text-slate-400 border-b border-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Severity</th>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Source</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            {alerts.map((alert) => (
              <tr 
                key={alert.id} 
                onClick={() => onSelectAlert(alert)}
                className="hover:bg-slate-700/30 cursor-pointer transition-colors"
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-xs font-bold ${getSeverityClass(alert.severity)}`}>
                    {getSeverityIcon(alert.severity)}
                    {alert.severity}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-200">{alert.title}</div>
                  <div className="text-xs text-slate-500 truncate max-w-[300px]">{alert.description}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-xs font-mono bg-slate-900 border border-slate-700 px-2 py-0.5 rounded text-slate-300">
                    {alert.source}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={`text-xs font-bold ${getStatusClass(alert.status)}`}>
                    {alert.status}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                  <div className="flex items-center gap-1.5 text-xs font-mono">
                    <Clock size={12} />
                    {new Date(alert.createdAt).toLocaleString()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Pagination */}
      <div className="p-4 border-t border-slate-700 bg-slate-900/50 flex items-center justify-between mt-auto">
        <div className="text-sm text-slate-400">
          Page <span className="font-semibold text-slate-200">{page + 1}</span> of <span className="font-semibold text-slate-200">{totalPages}</span>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => onPageChange(Math.max(0, page - 1))}
            disabled={page === 0}
            className="px-3 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-600 rounded text-sm text-white transition-colors"
          >
            Previous
          </button>
          <button 
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages - 1}
            className="px-3 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-600 rounded text-sm text-white transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
