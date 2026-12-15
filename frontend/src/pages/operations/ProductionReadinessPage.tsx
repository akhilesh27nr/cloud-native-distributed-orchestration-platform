import React from 'react';
import { useQueries } from '@tanstack/react-query';
import { fetchDatabaseAnalytics } from '../../api/analytics';
import { fetchBackups } from '../../api/backups';
import { fetchAlerts } from '../../api/analytics';
import { ShieldCheck, Server, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { apiClient } from '../../api/client';

export function ProductionReadinessPage() {
  const results = useQueries({
    queries: [
      { queryKey: ['db-analytics'], queryFn: fetchDatabaseAnalytics },
      { queryKey: ['backups'], queryFn: () => fetchBackups(0, 1) },
      { queryKey: ['alerts'], queryFn: () => fetchAlerts(0, 100) },
      { queryKey: ['health'], queryFn: () => apiClient.get('/v1/system/health').then(res => res.data) },
      { queryKey: ['config'], queryFn: () => apiClient.get('/v1/config').then(res => res.data) }
    ]
  });

  const [dbQuery, backupQuery, alertQuery, healthQuery, configQuery] = results;
  const isLoading = results.some(r => r.isLoading);

  const dbData = dbQuery.data as any;
  const backupData = backupQuery.data as any;
  const alertData = alertQuery.data as any;
  const healthData = healthQuery.data as any;
  const configData = configQuery.data as any;

  const checks = [
    {
      id: 'db-conn',
      name: 'Database Connections Optimal',
      description: 'Active connections are within safe bounds (< 150)',
      passed: dbData && dbData.activeConnections < 150,
      value: dbData ? `${dbData.activeConnections} active` : 'Unknown'
    },
    {
      id: 'db-slow',
      name: 'No Slow Queries',
      description: 'Zero queries running longer than 2 seconds',
      passed: dbData && (!dbData.slowQueries || dbData.slowQueries.length === 0),
      value: dbData?.slowQueries?.length ? `${dbData.slowQueries.length} slow queries` : '0 slow queries'
    },
    {
      id: 'backup-recent',
      name: 'Recent Backups',
      description: 'A completed backup exists',
      passed: backupData && backupData.items.some((b: any) => b.status === 'COMPLETED'),
      value: backupData?.items[0] ? `Last: ${backupData.items[0].status}` : 'No backups'
    },
    {
      id: 'no-critical-alerts',
      name: 'No Critical Alerts',
      description: 'There are no active CRITICAL security or system alerts',
      passed: alertData && alertData.items?.filter((a: any) => a.severity === 'CRITICAL' && a.status === 'OPEN').length === 0,
      value: alertData ? `${alertData.items?.filter((a: any) => a.severity === 'CRITICAL' && a.status === 'OPEN').length} critical alerts` : 'Unknown'
    },
    {
      id: 'health-ok',
      name: 'System Health Checks',
      description: 'All control plane health indicators are UP',
      passed: healthData && healthData.status === 'UP',
      value: healthData ? healthData.status : 'Unknown'
    },
    {
      id: 'config-tuned',
      name: 'Platform Config Tuned',
      description: 'Configurations are not empty and custom tuned',
      passed: configData && configData.length > 0,
      value: configData ? `${configData.length} configurations set` : 'Unknown'
    }
  ];

  const totalChecks = checks.length;
  const passedChecks = checks.filter(c => c.passed).length;
  const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;

  return (
    <RequireRole roles={['SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-emerald-400" size={28} />
          <h1 className="text-2xl font-bold">Production Readiness Score</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl shadow-lg flex flex-col items-center justify-center col-span-1 md:col-span-1">
            <h2 className="text-xl font-bold mb-4 text-slate-300">Overall Score</h2>
            <div className="relative w-32 h-32 flex items-center justify-center rounded-full border-8 border-slate-700">
              <div 
                className="absolute inset-0 rounded-full border-8 border-emerald-500"
                style={{ 
                  clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%)`, 
                  transform: `rotate(${(score / 100) * 360}deg)`,
                  opacity: score > 0 ? 1 : 0
                }} 
              />
              <span className="text-4xl font-bold z-10">{score}%</span>
            </div>
            <p className="mt-4 text-sm text-slate-400">
              {score >= 90 ? 'Ready for production.' : score >= 70 ? 'Proceed with caution.' : 'Not ready for production.'}
            </p>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-lg col-span-1 md:col-span-2 overflow-hidden flex flex-col">
            <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-semibold flex items-center gap-2">
                <Server size={18} /> Readiness Checklist
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
              {isLoading ? (
                <div className="text-center text-slate-500 py-12">Evaluating platform telemetry...</div>
              ) : (
                <div className="space-y-3">
                  {checks.map(check => (
                    <div key={check.id} className="p-4 bg-slate-900 border border-slate-700 rounded-lg flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5">
                          {check.passed ? (
                            <CheckCircle size={20} className="text-emerald-500" />
                          ) : (
                            <XCircle size={20} className="text-rose-500" />
                          )}
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-200">{check.name}</h4>
                          <p className="text-xs text-slate-400 mt-1">{check.description}</p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className={`px-2 py-1 rounded text-xs font-mono font-bold ${check.passed ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                          {check.value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
