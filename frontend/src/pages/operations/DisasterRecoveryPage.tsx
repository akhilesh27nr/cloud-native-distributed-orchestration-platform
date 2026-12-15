import React from 'react';
import { ShieldAlert } from 'lucide-react';

export function DisasterRecoveryPage() {
  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <ShieldAlert className="text-rose-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Disaster Recovery</h1>
          <p className="text-sm text-slate-400">Real-time DR posture and recovery planning</p>
        </div>
      </div>
      <div className="bg-rose-950/20 border border-rose-900/50 rounded-xl p-6 flex items-start gap-4 max-w-2xl text-left">
        <ShieldAlert className="text-rose-500 shrink-0 mt-1" size={28} />
        <div>
          <h3 className="text-lg font-bold text-rose-500 mb-2">Disaster Recovery Readiness Unavailable</h3>
          <p className="text-sm text-rose-200/70 leading-relaxed">The backend API exposes no contracts for DR readiness validation, RPO/RTO metrics, or service recovery orders. Generating synthetic DR metrics on the frontend is prohibited.</p>
          <p className="mt-4 text-[10px] font-mono text-rose-500/50 uppercase tracking-widest">Enforcing State Authority</p>
        </div>
      </div>
    </div>
  );
}
