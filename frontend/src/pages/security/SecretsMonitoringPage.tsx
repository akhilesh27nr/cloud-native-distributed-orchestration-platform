import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSecretsStatus } from '../../api/advanced';
import { KeyRound, ShieldAlert, CheckCircle, Clock } from 'lucide-react';

export function SecretsMonitoringPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['secrets'],
    queryFn: fetchSecretsStatus,
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <KeyRound className="text-amber-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Secrets & Credential Monitoring</h1>
          <p className="text-sm text-slate-400">Track TLS certificates, API keys, and database credential rotations without exposing raw values.</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg text-center">
          <div className="text-3xl font-black text-slate-200">{data?.totalSecrets ?? 0}</div>
          <div className="text-sm text-slate-400 font-semibold mt-1">Monitored Secrets</div>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 shadow-lg text-center">
          <div className="text-3xl font-black text-amber-400">{data?.expiringSoonCount ?? 0}</div>
          <div className="text-sm text-amber-500/80 font-semibold mt-1">Expiring Soon (&lt;30 days)</div>
        </div>
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5 shadow-lg text-center">
          <div className="text-3xl font-black text-rose-400">{data?.expiredCount ?? 0}</div>
          <div className="text-sm text-rose-500/80 font-semibold mt-1">Expired / Invalid</div>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg flex-1 overflow-hidden flex flex-col">
        <div className="p-4 bg-slate-900 border-b border-slate-700 font-bold">Credential Inventory</div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
          {isLoading ? (
            <div className="text-center text-slate-500 py-10">Scanning vaults...</div>
          ) : (
            data?.secrets?.map((s: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between bg-slate-900 border border-slate-700 p-4 rounded-lg">
                <div className="flex items-center gap-4">
                  {s.status === 'VALID' ? <CheckCircle size={24} className="text-emerald-400" /> : 
                   s.status === 'EXPIRING_SOON' ? <Clock size={24} className="text-amber-400" /> : 
                   <ShieldAlert size={24} className="text-rose-400" />}
                  <div>
                    <div className="font-bold text-slate-200">{s.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{s.type} • Last Rotated: {s.lastRotated}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-bold ${s.expiresInDays < 0 ? 'text-rose-400' : s.expiresInDays < 30 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {s.expiresInDays < 0 ? `Expired ${Math.abs(s.expiresInDays)} days ago` : `Expires in ${s.expiresInDays} days`}
                  </div>
                  <div className={`text-xs mt-1 px-2 py-0.5 rounded inline-block ${s.status === 'VALID' ? 'bg-emerald-500/20 text-emerald-400' : s.status === 'EXPIRING_SOON' ? 'bg-amber-500/20 text-amber-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {s.status}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
