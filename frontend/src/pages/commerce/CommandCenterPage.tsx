import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Radio, AlertTriangle, ShieldCheck, Database, Server, Crosshair } from 'lucide-react';
import { fetchActiveOrders } from '../../api/commerce';
import { getWorkers } from '../../api/workers';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { useAppStore } from '../../hooks/useAppStore';

export function CommandCenterPage() {
  const { categorizedEvents, recentEvents } = useGlobalEventsContext();
  const { namespaceId } = useAppStore();

  const { data: workersData } = useQuery({
    queryKey: ['soc-workers', namespaceId],
    queryFn: () => getWorkers(namespaceId),
    refetchInterval: 5000,
  });

  const { data: activeOrdersData } = useQuery({
    queryKey: ['soc-active-orders'],
    queryFn: fetchActiveOrders,
    refetchInterval: 5000,
  });

  const onlineWorkers = workersData?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status)).length || 0;
  const activeOrders = activeOrdersData?.items?.length || 0;
  
  const hasSecurityAlert = categorizedEvents.security?.length > 0;
  const recentEventsToDisplay = recentEvents.slice(-20).reverse(); // Last 20 events

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Crosshair size={28} className="text-rose-400 animate-pulse" />
          <h1 className="text-xl font-bold text-rose-400 tracking-wide font-mono">SOC COMMAND CENTER</h1>
        </div>
        <div className="flex items-center gap-2 text-sm font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded">
          <Radio size={14} className="animate-pulse" /> LIVE TELEMETRY
        </div>
      </div>
      
      {/* Top Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className={`border p-4 rounded-lg flex flex-col justify-center items-center ${hasSecurityAlert ? 'bg-rose-500/20 border-rose-500 text-rose-400 animate-pulse' : 'bg-slate-800/50 border-slate-700 text-slate-100'}`}>
          <span className="text-3xl font-bold">{hasSecurityAlert ? 'ALERT' : 'SECURE'}</span>
          <span className="text-xs uppercase tracking-widest mt-1">Platform Security</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-emerald-400">NOMINAL</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">System Health</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-blue-400">{onlineWorkers}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Online Workers</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-purple-400">{activeOrders}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Active Operations</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 min-h-0">
        {/* Global Event Stream */}
        <div className="col-span-2 bg-slate-900 border border-slate-700 rounded-lg shadow-lg flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-700 bg-slate-800/50 flex justify-between items-center">
            <h2 className="text-sm font-bold text-slate-300 font-mono flex items-center gap-2">
              <Activity size={16} className="text-cyan-400" /> GLOBAL EVENT FIRESTREAM
            </h2>
            <span className="text-xs font-mono text-cyan-400">{recentEvents.length} Events Rx</span>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1">
            {recentEventsToDisplay.map((evt: any, i: number) => {
              let rowColor = 'text-slate-300';
              if (evt.eventType.includes('SECURITY')) rowColor = 'text-rose-400';
              else if (evt.eventType.includes('WORKER')) rowColor = 'text-blue-400';
              else if (evt.eventType.includes('ORDER')) rowColor = 'text-purple-400';
              else if (evt.eventType.includes('DELIVERY')) rowColor = 'text-yellow-400';

              return (
                <div key={i} className="flex flex-col md:flex-row md:items-center gap-2 p-2 hover:bg-slate-800 rounded font-mono text-xs border border-transparent hover:border-slate-700">
                  <span className="text-slate-500 w-24 shrink-0">{new Date(evt.timestamp).toLocaleTimeString()}</span>
                  <span className={`font-bold w-48 shrink-0 truncate ${rowColor}`}>{evt.eventType}</span>
                  <span className="text-slate-400 truncate flex-1">{evt.businessReferenceId || evt.payload?.orderId || evt.payload?.sessionId || 'SYSTEM_EVENT'}</span>
                  <span className="text-slate-500 w-32 shrink-0 truncate text-right">{evt.sourceApplication}</span>
                </div>
              );
            })}
            {recentEventsToDisplay.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 italic">
                <Radio size={32} className="mb-2 opacity-50" />
                Listening for events...
              </div>
            )}
          </div>
        </div>

        {/* Sub-Panels */}
        <div className="col-span-1 flex flex-col gap-4 overflow-y-auto custom-scrollbar">
          {/* Security Subsystem */}
          <div className="bg-slate-900 border border-slate-700 rounded-lg shadow-lg p-4">
            <h2 className="text-sm font-bold text-slate-300 font-mono mb-3 flex items-center gap-2 border-b border-slate-700 pb-2">
              <ShieldCheck size={16} className="text-rose-400" /> THREAT DETECTION
            </h2>
            <div className="flex flex-col gap-2">
              {categorizedEvents.security?.slice(0, 5).map((evt: any, i: number) => (
                <div key={i} className="text-xs font-mono p-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded">
                  <div className="font-bold">{evt.eventType}</div>
                  <div>{evt.businessReferenceId} - {new Date(evt.timestamp).toLocaleTimeString()}</div>
                </div>
              ))}
              {(!categorizedEvents.security || categorizedEvents.security.length === 0) && (
                <div className="text-xs text-emerald-400 font-mono p-2 border border-emerald-500/20 bg-emerald-500/10 rounded">
                  No threats detected.
                </div>
              )}
            </div>
          </div>

          {/* Logistics Pulse */}
          <div className="bg-slate-900 border border-slate-700 rounded-lg shadow-lg p-4">
            <h2 className="text-sm font-bold text-slate-300 font-mono mb-3 flex items-center gap-2 border-b border-slate-700 pb-2">
              <Database size={16} className="text-blue-400" /> SYSTEM PULSE
            </h2>
            <div className="flex flex-col gap-2 text-xs font-mono">
              <div className="flex justify-between p-2 bg-slate-800 rounded">
                <span className="text-slate-400">Total Business Events:</span>
                <span className="text-slate-200">{categorizedEvents.business?.length || 0}</span>
              </div>
              <div className="flex justify-between p-2 bg-slate-800 rounded">
                <span className="text-slate-400">System Events:</span>
                <span className="text-slate-200">{categorizedEvents.system?.length || 0}</span>
              </div>
              <div className="flex justify-between p-2 bg-slate-800 rounded">
                <span className="text-slate-400">Worker Status Events:</span>
                <span className="text-slate-200">{categorizedEvents.system?.filter((e: any) => e.eventType.includes('WORKER')).length || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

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
