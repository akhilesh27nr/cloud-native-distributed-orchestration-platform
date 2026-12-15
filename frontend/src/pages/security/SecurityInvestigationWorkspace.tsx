import React, { useState } from 'react';
import { Search, ShieldAlert, Activity, GitCommit, User, Key, Server, Hash } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { fetchAuditEvents } from '../../api/audit';
import type { AuditEvent } from '../../api/audit';
import { RequireRole } from '../../components/auth/RequireRole';
import { AuditEventDetailView } from '../../components/security/AuditEventDetailView';

export function SecurityInvestigationWorkspace() {
  const [searchType, setSearchType] = useState<'correlationId' | 'actor'>('correlationId');
  const [searchValue, setSearchValue] = useState('');
  const [activeQuery, setActiveQuery] = useState({ type: 'correlationId', value: '' });
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchValue.trim()) {
      setActiveQuery({ type: searchType, value: searchValue.trim() });
    }
  };

  const { data: searchResults, isLoading, isError } = useQuery({
    queryKey: ['security', 'investigation', activeQuery.type, activeQuery.value],
    queryFn: () => {
      const filter: Record<string, string> = {};
      if (activeQuery.type === 'correlationId') filter.correlationId = activeQuery.value;
      if (activeQuery.type === 'actor') filter.actor = activeQuery.value;
      return fetchAuditEvents(0, 100, filter);
    },
    enabled: !!activeQuery.value,
    retry: false
  });

  const getEventIcon = (action: string) => {
    if (action.includes('LOGIN') || action.includes('AUTH') || action.includes('SESSION')) return <Key size={16} className="text-amber-500" />;
    if (action.includes('PERMISSION') || action.includes('ROLE')) return <User size={16} className="text-purple-500" />;
    if (action.includes('CONFIG')) return <Server size={16} className="text-blue-500" />;
    if (action.includes('SECURITY_INCIDENT')) return <ShieldAlert size={16} className="text-rose-500" />;
    return <Activity size={16} className="text-zinc-400" />;
  };

  const getOutcomeColor = (outcome: string) => {
    if (outcome === 'SUCCESS') return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
    if (outcome === 'FAILURE') return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
    return 'text-zinc-400 border-zinc-500/30 bg-zinc-500/10';
  };

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SECURITY_ADMIN', 'AUDITOR']}>
      <div className="flex flex-col h-full gap-6 text-zinc-200">
        <div className="flex items-center gap-3">
          <GitCommit className="text-indigo-400" size={28} />
          <h1 className="text-2xl font-bold text-zinc-100">Security Investigation Workspace</h1>
        </div>
        <p className="text-zinc-400 text-sm">
          Trace security events, correlate cross-system activity, and investigate anomalies.
        </p>

        <form onSubmit={handleSearch} className="flex gap-4 items-center bg-zinc-900 border border-zinc-800 p-4 rounded-lg">
          <select 
            value={searchType} 
            onChange={(e) => setSearchType(e.target.value as any)}
            className="bg-zinc-950 border border-zinc-700 rounded p-2 text-sm text-zinc-200 focus:outline-none"
          >
            <option value="correlationId">Correlation ID</option>
            <option value="actor">Actor / User ID</option>
          </select>

          <div className="flex-1 flex items-center gap-2 bg-zinc-950 border border-zinc-700 rounded p-2">
            {searchType === 'correlationId' ? <Hash size={16} className="text-zinc-500" /> : <User size={16} className="text-zinc-500" />}
            <input 
              type="text" 
              placeholder={searchType === 'correlationId' ? "Enter Correlation ID..." : "Enter User ID..."}
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="bg-transparent border-none text-sm text-zinc-200 focus:outline-none w-full placeholder-zinc-600"
            />
          </div>

          <button 
            type="submit" 
            disabled={!searchValue.trim()}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded font-medium flex items-center gap-2 transition-colors"
          >
            <Search size={16} />
            Investigate
          </button>
        </form>

        <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-800/50 flex justify-between items-center">
            <h3 className="font-semibold text-zinc-200">Investigation Timeline</h3>
            {activeQuery.value && (
              <span className="text-xs text-zinc-400">
                Showing results for <span className="font-mono text-indigo-400">{activeQuery.type} = {activeQuery.value}</span>
              </span>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-6">
            {!activeQuery.value ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 opacity-70">
                <Search size={48} className="mb-4" />
                <p>Enter a search parameter above to begin an investigation.</p>
              </div>
            ) : isLoading ? (
              <div className="h-full flex flex-col items-center justify-center">
                <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
                <span className="mt-4 text-zinc-400 text-sm">Correlating security events...</span>
              </div>
            ) : isError ? (
              <div className="p-4 bg-rose-900/20 border border-rose-500/30 text-rose-400 rounded">
                Failed to fetch audit events. Ensure you have the required permissions.
              </div>
            ) : searchResults?.items?.length === 0 ? (
              <div className="p-4 bg-zinc-800/50 border border-zinc-700 text-zinc-400 rounded text-center">
                No events found matching the criteria. Note: Relationships not explicitly linked by a correlation ID are unavailable.
              </div>
            ) : (
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-zinc-700 before:to-transparent">
                {searchResults?.items?.map((event: AuditEvent) => (
                  <div key={event.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    {/* Icon marker */}
                    <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-zinc-900 bg-zinc-800 text-zinc-300 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                      {getEventIcon(event.action)}
                    </div>
                    {/* Content card */}
                    <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-lg border border-zinc-800 bg-zinc-800/30 hover:bg-zinc-800/50 transition-colors shadow cursor-pointer" onClick={() => setSelectedEvent(event)}>
                      <div className="flex justify-between items-start mb-2">
                        <div className="font-bold text-zinc-200">{event.action}</div>
                        <div className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${getOutcomeColor(event.outcome)}`}>
                          {event.outcome}
                        </div>
                      </div>
                      <div className="text-xs text-zinc-400 mb-2">
                        {new Date(event.createdAt).toLocaleString()}
                      </div>
                      <div className="text-sm text-zinc-300 truncate">
                        {event.details}
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-xs">
                        <span className="text-zinc-500">Actor:</span>
                        <span className="font-mono text-zinc-300 truncate">{event.actorSubject}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedEvent && (
        <AuditEventDetailView event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </RequireRole>
  );
}
