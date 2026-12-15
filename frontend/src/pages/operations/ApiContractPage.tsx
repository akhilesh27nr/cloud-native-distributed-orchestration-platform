import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchApiContractStatus } from '../../api/advanced';
import { Braces, ShieldAlert, Check, Unplug } from 'lucide-react';

export function ApiContractPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['api-contracts'],
    queryFn: fetchApiContractStatus,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Braces className="text-fuchsia-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">API Contract Dashboard</h1>
          <p className="text-sm text-slate-400">Identify schema mismatches and breaking changes between frontend consumers and backend providers.</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg text-center flex flex-col justify-center">
          <div className="text-4xl font-black text-fuchsia-400">{data?.coveragePercent ?? 0}%</div>
          <div className="text-sm text-slate-400 font-semibold mt-2">OpenAPI Spec Coverage</div>
        </div>
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5 shadow-lg flex flex-col items-center justify-center">
          <ShieldAlert size={32} className="text-rose-400 mb-2" />
          <div className="text-xl font-bold text-rose-300">{data?.mismatchCount ?? 0} Mismatches</div>
          <div className="text-xs text-rose-500/80 mt-1">Detected in current environment</div>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 shadow-lg flex flex-col items-center justify-center">
          <Unplug size={32} className="text-amber-400 mb-2" />
          <div className="text-xl font-bold text-amber-300">{data?.deprecatedInUse ?? 0} Deprecated APIs</div>
          <div className="text-xs text-amber-500/80 mt-1">Actively consumed by clients</div>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex-1 overflow-hidden flex flex-col">
        <div className="p-4 bg-slate-900 border-b border-slate-700 font-bold flex justify-between items-center">
          <span>Contract Verification Results</span>
          <span className="text-xs font-mono text-slate-400">Powered by Pact / OpenAPI</span>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {isLoading ? (
            <div className="text-center text-slate-500 py-10">Validating schemas...</div>
          ) : (
            data?.endpoints?.map((ep: any, idx: number) => (
              <div key={idx} className={`border p-4 rounded-xl flex flex-col gap-3 ${ep.status === 'MISMATCH' ? 'bg-rose-950/20 border-rose-500/30' : ep.status === 'DEPRECATED' ? 'bg-amber-950/20 border-amber-500/30' : 'bg-slate-900 border-slate-700'}`}>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${ep.method === 'GET' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'}`}>{ep.method}</span>
                    <span className="font-mono text-slate-200">{ep.path}</span>
                  </div>
                  <span className={`px-2 py-1 rounded flex items-center gap-1 text-xs font-bold border ${ep.status === 'MATCH' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : ep.status === 'DEPRECATED' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'}`}>
                    {ep.status === 'MATCH' && <Check size={14} />} {ep.status}
                  </span>
                </div>
                
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="uppercase font-semibold text-[10px] tracking-wider text-slate-500">Consumers:</span>
                  {ep.consumers.map((c: string) => <span key={c} className="bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">{c}</span>)}
                </div>

                {ep.issue && (
                  <div className="bg-rose-500/10 text-rose-300 border border-rose-500/20 p-2 rounded text-xs font-mono mt-2">
                    {ep.issue}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
