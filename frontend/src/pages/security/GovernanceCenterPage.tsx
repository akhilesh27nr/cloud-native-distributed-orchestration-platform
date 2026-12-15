import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchChangeRequests, fetchDataExports, approveChangeRequest, rejectChangeRequest } from '../../api/governance';
import { fetchAuditMetrics, fetchAuditEvents } from '../../api/audit';
import type { AuditEvent } from '../../api/audit';
import { ShieldCheck, CheckCircle, XCircle, FileDown, Lock, Activity, Search } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

type TabType = 'approvals' | 'exports' | 'audit';

export function GovernanceCenterPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('approvals');

  const { data: requests } = useQuery({
    queryKey: ['change-requests'],
    queryFn: () => fetchChangeRequests(0, 50),
    refetchInterval: 10000,
  });

  const { data: exports } = useQuery({
    queryKey: ['data-exports'],
    queryFn: () => fetchDataExports(0, 50),
    refetchInterval: 10000,
  });

  const { data: metrics } = useQuery({
    queryKey: ['audit-metrics'],
    queryFn: fetchAuditMetrics,
    refetchInterval: 15000,
  });

  const approveMutation = useMutation({
    mutationFn: approveChangeRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['change-requests'] }),
  });

  const rejectMutation = useMutation({
    mutationFn: rejectChangeRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['change-requests'] }),
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'AUDITOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-teal-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Data Governance & Compliance</h1>
            <p className="text-sm text-slate-400">Change approvals, data exports, and enterprise access audit trail</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow">
            <div className="text-sm text-slate-400">Pending Approvals</div>
            <div className="text-2xl font-bold text-amber-400">{requests?.items.filter(r => r.status === 'PENDING').length || 0}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow">
            <div className="text-sm text-slate-400">Active Exports</div>
            <div className="text-2xl font-bold text-cyan-400">{exports?.items.filter(e => e.status === 'PROCESSING' || e.status === 'REQUESTED').length || 0}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow">
            <div className="text-sm text-slate-400">Auth / Failed Access</div>
            <div className="text-2xl font-bold text-purple-400">{metrics?.authEvents || 0} / {metrics?.failedAccess || 0}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow flex flex-col">
            <div className="text-sm text-slate-400 flex items-center justify-between">Retention Policy <Lock size={12} /></div>
            <div className="text-xs font-mono text-emerald-400 mt-1">Audit: 90 days</div>
            <div className="text-xs font-mono text-emerald-400">Executions: 30 days</div>
          </div>
        </div>

        <div className="flex border-b border-slate-700 overflow-x-auto shrink-0">
          {[
            { id: 'approvals', label: 'Change Approvals' },
            { id: 'exports', label: 'Data Exports' },
            { id: 'audit', label: 'Access Audit & History' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as TabType)}
              className={`pb-3 px-4 font-bold text-sm whitespace-nowrap transition-colors ${
                activeTab === t.id ? 'text-teal-400 border-b-2 border-teal-400' : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl flex-1 overflow-hidden shadow-lg flex flex-col">
          {activeTab === 'approvals' && (
            <div className="p-4 flex-1 overflow-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="text-xs uppercase bg-slate-900 sticky top-0">
                  <tr>
                    <th className="p-3">Request</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Requester</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests?.items.map(req => (
                    <tr key={req.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="p-3">
                        <div className="font-bold">{req.action}</div>
                        <div className="text-[10px] text-slate-500 font-mono mt-1">{new Date(req.createdAt).toLocaleString()}</div>
                      </td>
                      <td className="p-3 font-mono text-xs">{req.entityType} <br /><span className="text-[10px] text-slate-500">{req.entityId || 'N/A'}</span></td>
                      <td className="p-3 text-cyan-400 text-xs">{req.requesterSubject}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${req.status === 'PENDING' ? 'bg-amber-500/20 text-amber-400' : req.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {req.status === 'PENDING' ? (
                          <div className="flex justify-end gap-2">
                            <button onClick={() => approveMutation.mutate(req.id)} className="p-1 text-emerald-400 hover:bg-emerald-400/10 rounded"><CheckCircle size={18} /></button>
                            <button onClick={() => rejectMutation.mutate(req.id)} className="p-1 text-rose-400 hover:bg-rose-400/10 rounded"><XCircle size={18} /></button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-500">Reviewed by {req.reviewerSubject}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!requests || requests.items.length === 0) && <tr><td colSpan={5} className="p-8 text-center text-slate-500">No change requests found.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'exports' && (
            <div className="p-4 flex-1 overflow-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="text-xs uppercase bg-slate-900 sticky top-0">
                  <tr>
                    <th className="p-3">Resource</th>
                    <th className="p-3">Requester</th>
                    <th className="p-3">Filters</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">File</th>
                  </tr>
                </thead>
                <tbody>
                  {exports?.items.map(exp => (
                    <tr key={exp.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="p-3">
                        <div className="font-bold">{exp.resourceType}</div>
                        <div className="text-[10px] text-slate-500 font-mono mt-1">{new Date(exp.createdAt).toLocaleString()}</div>
                      </td>
                      <td className="p-3 text-cyan-400 text-xs">{exp.requesterSubject}</td>
                      <td className="p-3 text-[10px] text-slate-400 font-mono">{exp.filters || 'None'}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold ${exp.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-300'}`}>
                          {exp.status}
                        </span>
                      </td>
                      <td className="p-3">
                        {exp.status === 'COMPLETED' ? (
                          <a href={exp.fileUrl} className="flex items-center gap-1 text-teal-400 hover:underline text-xs"><FileDown size={14} /> Download</a>
                        ) : (
                          <span className="text-slate-500 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!exports || exports.items.length === 0) && <tr><td colSpan={5} className="p-8 text-center text-slate-500">No data exports found.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'audit' && <AccessAuditPanel />}
        </div>
      </div>
    </RequireRole>
  );
}

function AccessAuditPanel() {
  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['audit-events', page, { action: actionFilter || undefined }],
    queryFn: () => fetchAuditEvents(page, 50, { action: actionFilter || undefined }),
    refetchInterval: 10000,
  });

  return (
    <div className="flex flex-col h-full relative">
      <div className="p-4 border-b border-slate-700 bg-slate-900 flex justify-between items-center z-10">
        <h3 className="font-bold text-slate-100 flex items-center gap-2"><Activity size={18} /> Access & Event Log</h3>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1.5 text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Filter by action (e.g. VIEW, UPDATE)..."
              value={actionFilter}
              onChange={e => { setActionFilter(e.target.value); setPage(0); }}
              className="bg-slate-800 border border-slate-700 rounded text-sm px-3 py-1 pl-8 text-slate-200 focus:outline-none focus:border-teal-500 w-64"
            />
          </div>
          <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded p-1">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="px-2 py-0.5 text-xs text-slate-300 disabled:opacity-50 hover:bg-slate-700 rounded">Prev</button>
            <span className="text-xs font-mono text-slate-500 px-2">{page + 1}</span>
            <button disabled={!data || page >= data.totalPages - 1} onClick={() => setPage(p => p + 1)} className="px-2 py-0.5 text-xs text-slate-300 disabled:opacity-50 hover:bg-slate-700 rounded">Next</button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {isLoading ? (
          <div className="text-slate-400 p-4">Loading audit records...</div>
        ) : !data || data.items.length === 0 ? (
          <div className="text-center text-slate-500 p-8">No audit events found.</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 bg-slate-900 sticky top-0">
              <tr>
                <th className="p-3 font-medium">Timestamp</th>
                <th className="p-3 font-medium">Actor</th>
                <th className="p-3 font-medium">Action</th>
                <th className="p-3 font-medium">Resource</th>
                <th className="p-3 font-medium">Outcome</th>
                <th className="p-3 font-medium">IP / Details</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((event: AuditEvent) => (
                <tr key={event.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                  <td className="p-3 text-[11px] font-mono whitespace-nowrap text-slate-400">
                    {new Date(event.createdAt).toISOString().replace('T', ' ').substring(0, 19)}
                  </td>
                  <td className="p-3 font-medium text-teal-400">{event.actorSubject}</td>
                  <td className="p-3 font-mono text-xs">{event.action}</td>
                  <td className="p-3">
                    <span className="text-[10px] uppercase text-slate-500">{event.entityType}</span>
                    <br />
                    <span className="font-mono text-xs text-slate-300">{event.entityId}</span>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded text-[10px] font-bold ${
                      event.outcome === 'SUCCESS' ? 'bg-emerald-500/10 text-emerald-400' :
                      event.outcome === 'DENIED' ? 'bg-rose-500/10 text-rose-400' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {event.outcome}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="text-[10px] font-mono text-slate-500">{event.ipAddress || 'Unknown IP'}</div>
                    <div className="text-xs text-slate-400 truncate max-w-[200px]" title={event.details}>{event.details}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
