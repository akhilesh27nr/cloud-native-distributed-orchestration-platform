import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchInfrastructureHealth } from '../../api/analytics';
import { Server, Database, Activity, CheckCircle, XCircle } from 'lucide-react';

export function InfrastructureHealthPage() {
  const { data: health, isLoading } = useQuery({
    queryKey: ['infrastructure-health'],
    queryFn: fetchInfrastructureHealth,
    refetchInterval: 10000 // Refresh every 10s
  });

  if (isLoading) return <div className="p-8 text-center text-slate-400">Loading infrastructure telemetry...</div>;

  const getStatusIcon = (status: string) => {
    return status === 'UP' ? <CheckCircle className="text-emerald-400" size={24} /> : <XCircle className="text-rose-500" size={24} />;
  };

  const services = [
    { name: 'Control Plane API', icon: Server, data: health?.['control-plane'] },
    { name: 'PostgreSQL Database', icon: Database, data: health?.['postgresql'] },
    { name: 'Redis Cache', icon: Database, data: health?.['redis'] },
    { name: 'Worker Agent Cluster', icon: Activity, data: health?.['workers'] }
  ];

  return (
    <div className="flex flex-col gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Server className="text-cyan-400" size={28} />
        <h1 className="text-2xl font-bold">Infrastructure Health</h1>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {services.map((svc, idx) => {
          const Icon = svc.icon;
          const status = svc.data?.status || 'UNKNOWN';
          const isUp = status === 'UP';
          
          return (
            <div key={idx} className={`border ${isUp ? 'border-emerald-500/30 bg-emerald-950/10' : 'border-rose-500/50 bg-rose-950/20'} rounded-xl p-5 flex flex-col gap-4 shadow-lg`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={isUp ? 'text-emerald-400' : 'text-rose-400'} size={20} />
                  <h3 className="font-bold text-slate-200">{svc.name}</h3>
                </div>
                {getStatusIcon(status)}
              </div>
              
              <div className="flex flex-col gap-1 text-sm">
                {svc.data && Object.entries(svc.data).map(([k, v]) => {
                  if (k === 'status') return null;
                  return (
                    <div key={k} className="flex justify-between border-b border-slate-700/50 pb-1 last:border-0">
                      <span className="text-slate-400 capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</span>
                      <span className="font-mono text-slate-200">{String(v)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
