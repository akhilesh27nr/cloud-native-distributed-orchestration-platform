import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { downloadReport } from '../../api/governance';
import { useAppStore } from '../../hooks/useAppStore';
import { FileDown, FileText, Loader2 } from 'lucide-react';

const REPORT_TYPES = [
  {
    id: 'workflow_summary',
    label: 'Workflow Summary',
    description: 'All workflow executions with status, timing, and duration.',
    icon: '📊',
    color: 'border-cyan-500/30 hover:border-cyan-500/60',
  },
  {
    id: 'worker_performance',
    label: 'Worker Performance',
    description: 'Per-worker task totals, failure counts, and average duration.',
    icon: '⚙️',
    color: 'border-purple-500/30 hover:border-purple-500/60',
  },
  {
    id: 'audit_summary',
    label: 'Audit Summary',
    description: 'Full audit log of all platform actions with user, action, result.',
    icon: '🔍',
    color: 'border-amber-500/30 hover:border-amber-500/60',
  },
  {
    id: 'sla_compliance',
    label: 'SLA Compliance',
    description: 'Tasks vs SLA targets — shows which executions violated SLA.',
    icon: '⏱️',
    color: 'border-rose-500/30 hover:border-rose-500/60',
  },
  {
    id: 'orders',
    label: 'Order Executions',
    description: 'E-commerce orders extracted from workflow references.',
    icon: '🛍️',
    color: 'border-blue-500/30 hover:border-blue-500/60',
  },
  {
    id: 'payments',
    label: 'Payment Operations',
    description: 'Payment task executions with processing durations.',
    icon: '💳',
    color: 'border-green-500/30 hover:border-green-500/60',
  },
];

export function OperationalReportsPage() {
  const { namespaceId } = useAppStore();
  const [hours, setHours] = useState(24);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const downloadMutation = useMutation({
    mutationFn: ({ type }: { type: string }) => downloadReport(type, namespaceId ?? undefined, hours),
    onSuccess: (csvData, variables) => {
      const blob = new Blob([csvData], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${variables.type}_report_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setDownloadingId(null);
    },
    onError: () => setDownloadingId(null),
  });

  const handleDownload = (type: string) => {
    setDownloadingId(type);
    downloadMutation.mutate({ type });
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <FileDown className="text-emerald-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Operational Reports</h1>
            <p className="text-sm text-slate-400">Generate and download CSV reports from real platform data</p>
          </div>
        </div>
        <div className="flex gap-2 items-center">
          <span className="text-sm text-slate-400">Time Window:</span>
          {[1, 6, 24, 72, 168].map(h => (
            <button key={h} onClick={() => setHours(h)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${hours === h ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
              {h < 24 ? `${h}h` : `${h / 24}d`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {REPORT_TYPES.map(report => (
          <div key={report.id} className={`bg-slate-800 border ${report.color} rounded-xl p-6 flex flex-col gap-4 transition-all`}>
            <div className="flex items-start gap-4">
              <div className="text-4xl">{report.icon}</div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-100">{report.label}</h3>
                <p className="text-sm text-slate-400 mt-1">{report.description}</p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-700">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <FileText size={14} />
                CSV format • Last {hours < 24 ? `${hours} hours` : `${hours / 24} days`}
              </div>
              <button
                onClick={() => handleDownload(report.id)}
                disabled={downloadingId === report.id}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
              >
                {downloadingId === report.id
                  ? <><Loader2 size={16} className="animate-spin" /> Generating...</>
                  : <><FileDown size={16} /> Download CSV</>}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 mt-auto">
        <h3 className="font-semibold text-slate-300 mb-2 flex items-center gap-2"><FileText size={16} className="text-slate-400" /> Report Notes</h3>
        <ul className="text-sm text-slate-400 space-y-1">
          <li>• All reports are generated from live database data at the time of download.</li>
          <li>• Reports are limited to 500 rows for performance. Contact platform admin for bulk exports.</li>
          <li>• CSV files can be opened in Excel, Google Sheets, or any BI tool.</li>
          <li>• The time window filter applies to Workflow Summary and Task reports only.</li>
        </ul>
      </div>
    </div>
  );
}
