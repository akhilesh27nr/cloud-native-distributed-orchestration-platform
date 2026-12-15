import React, { useState, useEffect } from 'react';
import { Activity, Package, Play, ShieldAlert, ShoppingCart, Zap, Filter } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

// In a real implementation this would connect directly to the SSE stream or use GlobalEventsProvider
export function PlatformActivityFeedPage() {
  const { tenantId } = useAppStore();
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    // We mock the SSE stream for demonstration of the dense activity feed UI
    // The actual system has /events/stream which feeds GlobalEventsProvider
    
    let eventId = 0;
    const generateMockEvent = () => {
      const types = [
        { type: 'ORDER_PLACED', icon: <ShoppingCart size={14} className="text-emerald-400" />, source: 'ShopSphere' },
        { type: 'WORKFLOW_STARTED', icon: <Play size={14} className="text-blue-400" />, source: 'Orchestrator' },
        { type: 'TASK_COMPLETED', icon: <Activity size={14} className="text-purple-400" />, source: 'WorkerNode-1' },
        { type: 'PACKAGE_SHIPPED', icon: <Package size={14} className="text-amber-400" />, source: 'Warehouse' },
        { type: 'INCIDENT_CREATED', icon: <ShieldAlert size={14} className="text-red-400" />, source: 'ControlPlane' },
        { type: 'QUEUE_OVERLOAD', icon: <Zap size={14} className="text-orange-400" />, source: 'RabbitMQ' },
      ];
      
      const randomEvent = types[Math.floor(Math.random() * types.length)];
      
      return {
        id: `evt-${eventId++}`,
        timestamp: new Date().toISOString(),
        ...randomEvent,
        message: `System event: ${randomEvent.type} registered`,
        correlationId: `corr-${Math.floor(Math.random() * 100000)}`
      };
    };

    // Pre-fill
    setEvents(Array(15).fill(null).map(generateMockEvent).reverse());

    const interval = setInterval(() => {
      setEvents(prev => [generateMockEvent(), ...prev].slice(0, 50));
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200 p-2">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Activity className="text-emerald-500" size={28} />
          <h1 className="text-2xl font-bold">Platform Activity Feed</h1>
        </div>
        <button className="bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
          <Filter size={16} /> Filter Feed
        </button>
      </div>

      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-inner flex flex-col font-mono text-sm">
        <div className="grid grid-cols-12 gap-4 p-3 border-b border-slate-700 bg-slate-800/80 font-semibold text-slate-400 uppercase tracking-wider text-xs">
          <div className="col-span-2">Time</div>
          <div className="col-span-1">Type</div>
          <div className="col-span-2">Source</div>
          <div className="col-span-2">Correlation</div>
          <div className="col-span-5">Details</div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {events.map((event, i) => (
            <div key={event.id} className="grid grid-cols-12 gap-4 px-3 py-2 hover:bg-slate-800/80 rounded transition-colors group cursor-pointer border border-transparent hover:border-slate-700/50 items-center">
              <div className="col-span-2 text-slate-500 text-xs">
                {new Date(event.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.' + new Date(event.timestamp).getMilliseconds()}
              </div>
              <div className="col-span-1 flex justify-center">
                <div className="p-1.5 bg-slate-800 rounded-lg shadow-inner">
                  {event.icon}
                </div>
              </div>
              <div className="col-span-2 text-slate-300">
                {event.source}
              </div>
              <div className="col-span-2 text-blue-400 text-xs">
                {event.correlationId}
              </div>
              <div className="col-span-5 text-slate-400 group-hover:text-slate-200 transition-colors">
                <span className="font-bold text-slate-300">{event.type}</span> - {event.message}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
