import React, { useEffect, useState } from 'react';
import { ShieldAlert, AlertTriangle, ShieldCheck, Activity, Users, Lock, FileText, Database } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@mui/material';
import { fetchAuditMetrics } from '../../api/audit';
import { fetchAlerts } from '../../api/analytics';
import type { PlatformAlert } from '../../api/analytics';
import { fetchActiveSessions } from '../../api/security';
import type { UserSessionRepresentation } from '../../api/security';
import { getIncidents } from '../../api/observability';
import type { Incident } from '../../api/observability';
import { useQuery } from '@tanstack/react-query';

export function CybersecurityPanel() {
  const { data: metrics, isLoading: loadingMetrics } = useQuery({
    queryKey: ['security', 'audit-metrics'],
    queryFn: fetchAuditMetrics,
    refetchInterval: 30000
  });

  const { data: alertsData, isLoading: loadingAlerts } = useQuery({
    queryKey: ['security', 'alerts'],
    queryFn: () => fetchAlerts(0, 10),
    refetchInterval: 30000
  });

  const { data: sessions, isError: sessionError } = useQuery({
    queryKey: ['security', 'sessions'],
    queryFn: fetchActiveSessions,
    retry: false // Fail fast if no PLATFORM_ADMIN role
  });

  const { data: incidentsData } = useQuery({
    queryKey: ['observability', 'incidents'],
    queryFn: getIncidents,
    refetchInterval: 30000
  });

  const securityAlerts = alertsData?.items?.filter(a => a.source === 'SECURITY') || [];
  const activeSecurityIncidents = incidentsData?.filter((i: Incident) => i.status !== 'RESOLVED' && i.source === 'SECURITY') || [];

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return <ShieldAlert size={20} className="text-rose-500" />;
      case 'HIGH': return <AlertTriangle size={20} className="text-orange-500" />;
      default: return <ShieldCheck size={20} className="text-blue-500" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return 'bg-rose-900/50 text-rose-400 border-rose-800';
      case 'HIGH': return 'bg-orange-900/50 text-orange-400 border-orange-800';
      default: return 'bg-blue-900/50 text-blue-400 border-blue-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xl font-bold text-zinc-100">
        <ShieldAlert size={24} className="text-indigo-500" />
        Security Operations Overview
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col items-center justify-center space-y-2">
          <Activity size={24} className="text-indigo-400" />
          <span className="text-zinc-400 text-sm">Auth Events (24h)</span>
          <span className="text-2xl font-bold text-zinc-200">
            {loadingMetrics ? '...' : (metrics?.authEvents || 0)}
          </span>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col items-center justify-center space-y-2">
          <Lock size={24} className="text-rose-400" />
          <span className="text-zinc-400 text-sm">Failed Access</span>
          <span className="text-2xl font-bold text-zinc-200">
            {loadingMetrics ? '...' : (metrics?.failedAccess || 0)}
          </span>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col items-center justify-center space-y-2">
          <FileText size={24} className="text-emerald-400" />
          <span className="text-zinc-400 text-sm">Config Changes</span>
          <span className="text-2xl font-bold text-zinc-200">
            {loadingMetrics ? '...' : (metrics?.configChanges || 0)}
          </span>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col items-center justify-center space-y-2">
          <Database size={24} className="text-amber-400" />
          <span className="text-zinc-400 text-sm">Data Exports</span>
          <span className="text-2xl font-bold text-zinc-200">
            {loadingMetrics ? '...' : (metrics?.exportActivity || 0)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-zinc-900 border-zinc-800 col-span-1 border shadow-none" sx={{ color: 'white' }}>
          <CardHeader title="Access Intelligence" titleTypographyProps={{ className: "text-lg font-bold text-zinc-100" }} />
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center p-3 bg-zinc-800/50 border border-zinc-800 rounded">
              <span className="text-zinc-300">Active Sessions</span>
              {sessionError ? (
                <span className="text-xs text-zinc-500 uppercase">Unauthorized</span>
              ) : (
                <span className="text-xl font-bold text-indigo-400">{sessions?.length ?? '...'}</span>
              )}
            </div>
            <div className="flex justify-between items-center p-3 bg-zinc-800/50 border border-zinc-800 rounded">
              <span className="text-zinc-300">Permission Changes</span>
              <span className="text-xl font-bold text-amber-400">{metrics?.permissionChanges || 0}</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-zinc-800/50 border border-zinc-800 rounded">
              <span className="text-zinc-300">Active Sec. Incidents</span>
              <span className={`text-xl font-bold ${activeSecurityIncidents.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {activeSecurityIncidents.length}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900 border-zinc-800 col-span-1 md:col-span-2 border shadow-none" sx={{ color: 'white' }}>
          <CardHeader title="Live Security Alerts" titleTypographyProps={{ className: "text-lg font-bold text-zinc-100" }} />
          <CardContent className="space-y-3 max-h-[400px] overflow-y-auto">
            {loadingAlerts ? (
              <div className="text-center p-8 text-zinc-500">Loading alerts...</div>
            ) : securityAlerts.length > 0 ? (
              securityAlerts.map(alert => (
                <div key={alert.id} className="flex gap-4 p-4 bg-zinc-800/30 border border-zinc-800 rounded items-start hover:bg-zinc-800/50 transition-colors">
                  <div className="mt-1">
                    {getSeverityIcon(alert.severity)}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">{alert.title}</span>
                      <span className="text-xs text-zinc-500">{new Date(alert.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="text-sm text-zinc-400 mt-1">
                      {alert.description}
                    </div>
                    {alert.relatedResourceId && (
                      <div className="text-xs text-zinc-500 mt-2">
                        Target: <span className="font-mono">{alert.relatedResourceId}</span>
                      </div>
                    )}
                  </div>
                  <div>
                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border ${getSeverityColor(alert.severity)}`}>
                      {alert.severity}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center p-8 text-zinc-500">
                <ShieldCheck size={48} className="mx-auto mb-4 opacity-30 text-emerald-500" />
                No active security alerts found.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
