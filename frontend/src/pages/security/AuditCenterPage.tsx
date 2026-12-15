import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAuditEvents } from '../../api/audit';
import type { AuditEvent } from '../../api/audit';
import { Shield, Search, FileText, CheckCircle, XCircle } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { AuditEventTable } from '../../components/security/AuditEventTable';
import { AuditEventDetailView } from '../../components/security/AuditEventDetailView';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { useQueryClient } from '@tanstack/react-query';

export function AuditCenterPage() {
  const [activeTab, setActiveTab] = useState<'all' | 'privileged' | 'auth'>('all');
  const [page, setPage] = useState(0);
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  // Debounced search logic for actor
  const [debouncedActor, setDebouncedActor] = useState(actorFilter);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedActor(actorFilter), 500);
    return () => clearTimeout(timer);
  }, [actorFilter]);

  // Derived filters based on tab
  let finalActionFilter = actionFilter;
  if (activeTab === 'auth') {
    finalActionFilter = actionFilter || 'LOGIN';
  } else if (activeTab === 'privileged') {
    finalActionFilter = actionFilter || 'PERMISSION';
  }

  const { data, isLoading } = useQuery({
    queryKey: ['audit-events', activeTab, page, debouncedActor, finalActionFilter, outcomeFilter, entityFilter],
    queryFn: () => fetchAuditEvents(page, 50, { 
      actor: debouncedActor, 
      action: finalActionFilter,
      outcome: outcomeFilter,
      entityType: entityFilter
    }),
    refetchInterval: 15000, // Background refresh
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'AUDITOR']}>
      <div className="flex flex-col h-full gap-6 text-zinc-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="text-indigo-400" size={28} />
            <h1 className="text-2xl font-bold text-zinc-100">Enterprise Audit Center</h1>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800">
          {(['all', 'privileged', 'auth'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setPage(0);
                setActionFilter('');
                setOutcomeFilter('');
              }}
              className={`px-4 py-2 font-medium text-sm transition-colors border-b-2 ${
                activeTab === tab 
                  ? 'border-indigo-500 text-indigo-400' 
                  : 'border-transparent text-zinc-400 hover:text-zinc-300'
              }`}
            >
              {tab === 'all' ? 'All Audit Events' : tab === 'privileged' ? 'Privileged Actions' : 'Authentication Activity'}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap bg-zinc-900/50 p-3 rounded-lg border border-zinc-800">
          <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-lg p-2 flex-1 min-w-[200px]">
            <Search size={16} className="text-zinc-500" />
            <input 
              type="text" 
              placeholder="Search by Actor..."
              value={actorFilter}
              onChange={(e) => { setActorFilter(e.target.value); setPage(0); }}
              className="bg-transparent border-none text-sm text-zinc-200 focus:outline-none w-full placeholder-zinc-600"
            />
          </div>
          
          {activeTab === 'all' && (
            <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-lg p-2 min-w-[150px]">
              <input 
                type="text" 
                placeholder="Filter by Action..."
                value={actionFilter}
                onChange={(e) => { setActionFilter(e.target.value); setPage(0); }}
                className="bg-transparent border-none text-sm text-zinc-200 focus:outline-none w-full placeholder-zinc-600"
              />
            </div>
          )}
          
          {activeTab === 'privileged' && (
            <select 
              value={actionFilter} 
              onChange={(e) => { setActionFilter(e.target.value); setPage(0); }}
              className="bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-sm text-zinc-200 focus:outline-none min-w-[150px]"
            >
              <option value="PERMISSION">Permission Changes</option>
              <option value="CONFIG">Configuration Changes</option>
            </select>
          )}

          {activeTab === 'auth' && (
            <select 
              value={actionFilter} 
              onChange={(e) => { setActionFilter(e.target.value); setPage(0); }}
              className="bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-sm text-zinc-200 focus:outline-none min-w-[150px]"
            >
              <option value="LOGIN">Login Attempts</option>
              <option value="LOGOUT">Logouts</option>
              <option value="SESSION_REVOKE">Session Revocations</option>
            </select>
          )}

          <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-lg p-2 min-w-[150px]">
            <input 
              type="text" 
              placeholder="Resource Type..."
              value={entityFilter}
              onChange={(e) => { setEntityFilter(e.target.value); setPage(0); }}
              className="bg-transparent border-none text-sm text-zinc-200 focus:outline-none w-full placeholder-zinc-600"
            />
          </div>

          <select 
            value={outcomeFilter} 
            onChange={(e) => { setOutcomeFilter(e.target.value); setPage(0); }}
            className="bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-sm text-zinc-200 focus:outline-none min-w-[150px]"
          >
            <option value="">All Outcomes</option>
            <option value="SUCCESS">Success / Allowed</option>
            <option value="FAILURE">Failure / Denied</option>
          </select>
        </div>

        {/* Table View */}
        <div className="flex-1 overflow-hidden flex flex-col min-h-[400px]">
          <AuditEventTable 
            events={data?.items || []}
            isLoading={isLoading}
            onSelectEvent={setSelectedEvent}
            page={page}
            totalPages={data?.totalPages || 0}
            onPageChange={setPage}
          />
        </div>
      </div>

      {selectedEvent && (
        <AuditEventDetailView 
          event={selectedEvent} 
          onClose={() => setSelectedEvent(null)} 
        />
      )}
    </RequireRole>
  );
}
