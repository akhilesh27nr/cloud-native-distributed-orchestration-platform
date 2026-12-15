import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchLogs } from '../../api/observability';
import { commerceClient } from '../../api/commerce';
import { Terminal, Search, Filter, Play, Pause, AlertTriangle, AlertCircle, Info, Hash } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function LogExplorerPage() {
  const { tenantId } = useAppStore();
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [isLive, setIsLive] = useState(true);
  const [level, setLevel] = useState<string>('');
  const [service, setService] = useState<string>('');
  const [timeRange, setTimeRange] = useState<number>(24); // Hours
  const [showFilters, setShowFilters] = useState(false);

  // Debounce text search
  useEffect(() => {
    const timer = setTimeout(() => setQuery(queryInput), 500);
    return () => clearTimeout(timer);
  }, [queryInput]);

  const { data: logs, isLoading } = useQuery({
    queryKey: ['logs', tenantId, query, level, service, timeRange],
    queryFn: async () => {
      const to = new Date().toISOString();
      const from = new Date(Date.now() - timeRange * 3600000).toISOString();

      const [cpLogs, shopEventsRes] = await Promise.all([
        searchLogs({
          query: query || undefined,
          level: level || undefined,
          service: service && service !== 'shopsphere-api' ? service : undefined,
          from,
          to,
        }).catch(() => []),
        commerceClient.get('/events/recent?size=100').then((r) => r.data?.items || []).catch(() => []),
      ]);

      const shopLogs = (!service || service === 'shopsphere-api' || service === 'SHOPSPHERE')
        ? (shopEventsRes as any[])
            .filter((ev) => !ev.timestamp || ev.timestamp >= from)
            .map((ev) => {
              const meta = ev.metadata || ev.payload || {};
              const lvl =
                ev.severity === 'CRITICAL' || String(ev.eventType).includes('FAIL') || String(ev.eventType).includes('ERROR')
                  ? 'ERROR'
                  : ev.severity === 'WARNING' || String(ev.eventType).includes('RETRY')
                    ? 'WARN'
                    : 'INFO';
              const parts = [
                ev.eventType,
                ev.customerName ? `customer=${ev.customerName}` : ev.sessionId ? `session=${String(ev.sessionId).slice(0, 8)}` : null,
                ev.orderNumber ? `order=${ev.orderNumber}` : ev.orderId ? `order=${String(ev.orderId).slice(0, 8)}` : null,
                meta.currentPage || meta.currentUrl ? `page=${meta.currentPage || meta.currentUrl}` : null,
                meta.currentAction ? `action="${meta.currentAction}"` : meta.productName ? `product="${meta.productName}"` : null,
              ].filter(Boolean);
              return {
                id: ev.eventId || `${ev.eventType}-${ev.timestamp}`,
                timestamp: ev.timestamp,
                level: lvl,
                service: 'shopsphere-api',
                message: parts.join(' | '),
              };
            })
        : [];

      const merged = [...(service === 'shopsphere-api' ? [] : cpLogs), ...shopLogs].filter((entry) => {
        if (level && String(entry.level).toUpperCase() !== level.toUpperCase()) return false;
        if (query && !`${entry.service} ${entry.message}`.toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      });

      return merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    },
    enabled: !!tenantId,
    refetchInterval: isLive ? 3000 : false
  });

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'ERROR': return 'text-red-400 bg-red-400/10';
      case 'WARN': return 'text-amber-400 bg-amber-400/10';
      case 'INFO': return 'text-blue-400 bg-blue-400/10';
      case 'DEBUG': return 'text-slate-400 bg-slate-400/10';
      default: return 'text-slate-300 bg-slate-300/10';
    }
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'ERROR': return <AlertCircle size={14} />;
      case 'WARN': return <AlertTriangle size={14} />;
      case 'INFO': return <Info size={14} />;
      default: return <Hash size={14} />;
    }
  };

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200 p-2">
      <div className="flex items-center gap-3">
        <Terminal className="text-emerald-400" size={28} />
        <h1 className="text-2xl font-bold">Real-Time Log Explorer</h1>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search logs by correlation ID, trace ID, workflow, task..." 
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-mono"
          />
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 border ${showFilters ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' : 'bg-slate-700 hover:bg-slate-600 border-slate-600 text-white'}`}
          >
            <Filter size={16} /> Filters
          </button>
          <button 
            onClick={() => setIsLive(!isLive)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 border ${isLive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20' : 'bg-slate-700 text-slate-300 border-slate-600 hover:bg-slate-600'}`}
          >
            {isLive ? <><Pause size={16} /> Pause Stream</> : <><Play size={16} /> Resume Stream</>}
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg flex flex-wrap gap-4 animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col gap-1.5 min-w-[150px]">
            <label className="text-xs font-bold text-slate-400 uppercase">Level</label>
            <select 
              value={level} 
              onChange={e => setLevel(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All Levels</option>
              <option value="ERROR">ERROR</option>
              <option value="WARN">WARN</option>
              <option value="INFO">INFO</option>
              <option value="DEBUG">DEBUG</option>
            </select>
          </div>
          
          <div className="flex flex-col gap-1.5 min-w-[150px]">
            <label className="text-xs font-bold text-slate-400 uppercase">Service</label>
            <select 
              value={service} 
              onChange={e => setService(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All Services</option>
              <option value="shopsphere-api">shopsphere-api</option>
              <option value="SHOPSPHERE">SHOPSPHERE (worker/tasks)</option>
              <option value="control-plane">control-plane</option>
              <option value="worker-agent">worker-agent</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5 min-w-[150px]">
            <label className="text-xs font-bold text-slate-400 uppercase">Time Range</label>
            <select 
              value={timeRange} 
              onChange={e => setTimeRange(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
            >
              <option value={1}>Last 1 Hour</option>
              <option value={6}>Last 6 Hours</option>
              <option value={24}>Last 24 Hours</option>
              <option value={168}>Last 7 Days</option>
            </select>
          </div>
        </div>
      )}

      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-inner flex flex-col font-mono text-sm">
        <div className="grid grid-cols-12 gap-4 p-3 border-b border-slate-700 bg-slate-800/80 font-semibold text-slate-400 uppercase tracking-wider text-xs">
          <div className="col-span-2">Timestamp</div>
          <div className="col-span-1">Level</div>
          <div className="col-span-2">Service</div>
          <div className="col-span-7">Message</div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoading && !logs ? (
            <div className="flex items-center justify-center h-full text-slate-500">Connecting to log stream...</div>
          ) : logs?.length === 0 ? (
            <div className="flex items-center justify-center h-full text-slate-500">No logs found matching criteria.</div>
          ) : (
            logs?.map((log, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 px-3 py-1.5 hover:bg-slate-800/50 rounded transition-colors group cursor-text border border-transparent hover:border-slate-700/50">
                <div className="col-span-2 text-slate-500">
                  {new Date(log.timestamp).toISOString().replace('T', ' ')}
                </div>
                <div className="col-span-1">
                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${getLevelColor(log.level)}`}>
                    {getLevelIcon(log.level)} {log.level}
                  </span>
                </div>
                <div className="col-span-2 text-indigo-400 font-bold">
                  [{log.service}]
                </div>
                <div className="col-span-7 text-slate-300 break-all group-hover:text-slate-100 transition-colors">
                  {log.message}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
