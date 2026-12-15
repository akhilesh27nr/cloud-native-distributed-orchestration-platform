import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTraceLineage } from '../../api/advanced';
import { Network, Search, Link as LinkIcon, Database } from 'lucide-react';

export function DataLineagePage() {
  const [orderId, setOrderId] = useState('');
  const [fetchParam, setFetchParam] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['lineage', fetchParam],
    queryFn: () => fetchTraceLineage(fetchParam!),
    enabled: !!fetchParam,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Network className="text-cyan-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Data Lineage Viewer</h1>
          <p className="text-sm text-slate-400">Trace business object relationships from Customer to Delivery.</p>
        </div>
      </div>

      <div className="flex gap-4 items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
          <input className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-slate-200"
                 placeholder="Search by Order ID or Workflow UUID..."
                 value={orderId} onChange={e => setOrderId(e.target.value)}
                 onKeyDown={e => e.key === 'Enter' && setFetchParam(orderId)} />
        </div>
        <button onClick={() => setFetchParam(orderId)} className="bg-cyan-600 hover:bg-cyan-700 px-4 py-2 rounded-lg font-semibold">
          Trace Lineage
        </button>
      </div>

      <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-lg flex-1 relative overflow-hidden flex flex-col justify-center items-center p-8">
        {/* Background Grid Pattern */}
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
        
        {!fetchParam ? (
          <div className="text-slate-500 flex flex-col items-center gap-3 relative z-10">
            <Database size={48} className="opacity-50" />
            <p>Enter an Order ID to generate the lineage graph</p>
          </div>
        ) : isLoading ? (
          <div className="text-cyan-400 animate-pulse relative z-10">Traversing object relationships...</div>
        ) : !data?.nodes?.length ? (
          <div className="text-rose-400 relative z-10">No lineage found for this identifier.</div>
        ) : (
          <div className="relative z-10 w-full max-w-5xl flex flex-wrap justify-center gap-6 items-center pt-8">
            {/* Simple visual representation of nodes in a flow */}
            {data.nodes.map((node: any, idx: number) => (
              <React.Fragment key={node.id}>
                {idx > 0 && <div className="hidden md:flex flex-col items-center justify-center w-12 text-cyan-500/50">
                  <div className="h-0.5 w-full bg-cyan-500/30"></div>
                  <LinkIcon size={14} className="my-1" />
                  <div className="h-0.5 w-full bg-cyan-500/30"></div>
                </div>}
                
                <div className="bg-slate-800 border-2 border-cyan-500/30 rounded-xl p-4 shadow-xl shadow-cyan-900/20 flex flex-col items-center min-w-[160px] transform transition-transform hover:scale-105 hover:border-cyan-400">
                  <div className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-2">{node.type}</div>
                  <div className="font-mono text-[11px] text-slate-300 break-all text-center">{node.id}</div>
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
