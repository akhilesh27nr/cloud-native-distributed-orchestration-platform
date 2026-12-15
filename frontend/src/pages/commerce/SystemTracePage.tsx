import React, { useState, useMemo } from 'react';
import { Search, Network, ArrowRight, Activity } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { useQuery } from '@tanstack/react-query';
import { fetchActiveOrders, fetchActiveCarts, fetchActiveSessions } from '../../api/commerce';

export function SystemTracePage() {
  const [query, setQuery] = useState('');
  const [searchTriggered, setSearchTriggered] = useState('');
  
  const { recentEvents } = useGlobalEventsContext();

  const { data: activeOrdersData } = useQuery({ queryKey: ['active-orders'], queryFn: fetchActiveOrders });
  const { data: activeCartsData } = useQuery({ queryKey: ['active-carts'], queryFn: fetchActiveCarts });
  const { data: activeSessionsData } = useQuery({ queryKey: ['active-sessions'], queryFn: fetchActiveSessions });

  const traceResult = useMemo(() => {
    if (!searchTriggered) return null;
    const q = searchTriggered.toLowerCase().trim();
    
    const orders = activeOrdersData?.items || [];
    const carts = activeCartsData?.items || [];
    const sessions = activeSessionsData?.items || [];

    // Find any matching entity
    let foundOrder = orders.find((o: any) => o.orderId.toLowerCase().includes(q) || (o.workflowExecutionId || '').toLowerCase().includes(q));
    let foundCart = carts.find((c: any) => c.cartId.toLowerCase().includes(q) || (c.sessionId || '').toLowerCase().includes(q));
    let foundSession = sessions.find((s: any) => s.sessionId.toLowerCase().includes(q) || (s.customerId || '').toLowerCase().includes(q));

    // Try to link them together
    let sessionId = foundSession?.sessionId || foundCart?.sessionId || foundOrder?.customerId; // Note: In this system, sometimes session is tied to customer
    let cartId = foundCart?.cartId;
    let orderId = foundOrder?.orderId;
    let workflowId = foundOrder?.workflowExecutionId;

    if (!foundOrder && (sessionId || cartId)) {
      // Find order by customerId (proxy for session in this simplified mapping if needed)
      foundOrder = orders.find((o: any) => o.customerId === foundSession?.customerId);
      if (foundOrder) {
        orderId = foundOrder.orderId;
        workflowId = foundOrder.workflowExecutionId;
      }
    }

    if (!foundCart && sessionId) {
      foundCart = carts.find((c: any) => c.sessionId === sessionId);
      if (foundCart) cartId = foundCart.cartId;
    }

    if (!foundSession && sessionId) {
      foundSession = sessions.find((s: any) => s.sessionId === sessionId);
    }

    // Related events
    const relatedEvents = recentEvents.filter((e: any) => {
      const p = JSON.stringify(e).toLowerCase();
      return p.includes(q) || 
             (sessionId && p.includes(sessionId.toLowerCase())) || 
             (cartId && p.includes(cartId.toLowerCase())) || 
             (orderId && p.includes(orderId.toLowerCase())) ||
             (workflowId && p.includes(workflowId.toLowerCase()));
    });

    return {
      sessionId,
      cartId,
      orderId,
      workflowId,
      events: relatedEvents
    };
  }, [searchTriggered, activeOrdersData, activeCartsData, activeSessionsData, recentEvents]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchTriggered(query);
  };

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Network size={28} className="text-indigo-400" />
          <h1 className="text-xl font-bold text-indigo-400 tracking-wide font-mono">CROSS-SYSTEM TRACE</h1>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-700 rounded-lg p-6 shadow-lg">
        <form onSubmit={handleSearch} className="flex gap-4 max-w-2xl">
          <input 
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Session ID, Cart ID, Order ID, Workflow ID..."
            className="flex-1 bg-slate-800 border border-slate-600 rounded px-4 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 font-mono text-sm"
          />
          <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 px-6 py-2 rounded font-bold text-white shadow flex items-center gap-2 transition-colors">
            <Search size={16} /> Trace
          </button>
        </form>
        <p className="text-xs text-slate-500 mt-2 font-mono">Input any identifier to correlate all related objects and events across the platform.</p>
      </div>

      {searchTriggered && traceResult && (
        <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
          <div className="lg:w-1/3 flex flex-col gap-4">
            <div className="bg-slate-900 border border-slate-700 rounded-lg p-6 shadow-lg flex-1">
              <h2 className="text-sm font-bold text-slate-300 font-mono mb-4 border-b border-slate-700 pb-2 flex items-center gap-2">
                <Network size={16} className="text-indigo-400" /> IDENTIFIER GRAPH
              </h2>
              <div className="flex flex-col gap-2 font-mono text-sm relative">
                <div className="absolute left-[11px] top-4 bottom-4 w-px bg-slate-700 z-0"></div>
                
                <div className="flex gap-4 relative z-10">
                  <div className={`mt-1 rounded-full p-1 border ${traceResult.sessionId ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>
                    <div className="w-2 h-2 rounded-full bg-current"></div>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase">Session ID</span>
                    <span className={`truncate max-w-[200px] ${traceResult.sessionId ? 'text-slate-200' : 'text-slate-600'}`}>{traceResult.sessionId || 'Unknown'}</span>
                  </div>
                </div>

                <div className="flex gap-4 relative z-10 mt-4">
                  <div className={`mt-1 rounded-full p-1 border ${traceResult.cartId ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>
                    <div className="w-2 h-2 rounded-full bg-current"></div>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase">Cart ID</span>
                    <span className={`truncate max-w-[200px] ${traceResult.cartId ? 'text-slate-200' : 'text-slate-600'}`}>{traceResult.cartId || 'Unknown'}</span>
                  </div>
                </div>

                <div className="flex gap-4 relative z-10 mt-4">
                  <div className={`mt-1 rounded-full p-1 border ${traceResult.orderId ? 'bg-purple-500/20 border-purple-500 text-purple-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>
                    <div className="w-2 h-2 rounded-full bg-current"></div>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase">Order ID</span>
                    <span className={`truncate max-w-[200px] ${traceResult.orderId ? 'text-slate-200' : 'text-slate-600'}`}>{traceResult.orderId || 'Unknown'}</span>
                  </div>
                </div>

                <div className="flex gap-4 relative z-10 mt-4">
                  <div className={`mt-1 rounded-full p-1 border ${traceResult.workflowId ? 'bg-fuchsia-500/20 border-fuchsia-500 text-fuchsia-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>
                    <div className="w-2 h-2 rounded-full bg-current"></div>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase">Workflow Execution ID</span>
                    <span className={`truncate max-w-[200px] ${traceResult.workflowId ? 'text-slate-200' : 'text-slate-600'}`}>{traceResult.workflowId || 'Unknown'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:w-2/3 bg-slate-900 border border-slate-700 rounded-lg shadow-lg flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-700 bg-slate-800/50 flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2">
                <Activity size={16} className="text-emerald-400" /> CORRELATED EVENTS
              </h2>
              <span className="text-xs font-mono text-emerald-400">{traceResult.events.length} Matching</span>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-2">
              {traceResult.events.length > 0 ? (
                traceResult.events.map((evt: any, i: number) => (
                  <div key={i} className="flex flex-col p-3 bg-slate-800/50 border border-slate-700 rounded font-mono text-xs gap-1">
                    <div className="flex justify-between items-center text-slate-300">
                      <span className="font-bold text-emerald-400">{evt.eventType}</span>
                      <span className="text-slate-500">{new Date(evt.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-400">Source: {evt.sourceApplication} | Ref: {evt.businessReferenceId || 'N/A'}</div>
                    {evt.payload && (
                      <pre className="mt-2 bg-slate-950 p-2 rounded overflow-x-auto text-[10px] text-slate-400 border border-slate-800">
                        {JSON.stringify(evt.payload, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 italic p-8">
                  No matching events found in the live stream for this trace.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
}
