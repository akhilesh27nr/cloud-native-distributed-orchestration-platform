import React, { useState } from 'react';
import { Bell, BellRing, Settings, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  fetchNotificationPreferences,
  updateNotificationPreference,
} from '../../api/notifications';
import type { PlatformNotification } from '../../api/notifications';

type TabType = 'operator' | 'preferences';

const PREF_TYPES = [
  { type: 'WORKFLOW_FAILED', label: 'Workflow Failure Alerts', desc: 'Alert when any workflow enters FAILED or COMPENSATION state' },
  { type: 'WORKER_OFFLINE', label: 'Worker Offline Alerts', desc: 'Alert when a worker misses heartbeat threshold' },
  { type: 'SLA_BREACH', label: 'SLA Breach Warnings', desc: 'Notify when execution latency exceeds target threshold' },
  { type: 'SECURITY_ALERT', label: 'Security Incident Alerts', desc: 'Critical authentication & authorization anomaly alerts' },
];

export function NotificationCenterPage() {
  const [activeTab, setActiveTab] = useState<TabType>('operator');

  const TABS: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'operator', label: 'Operator / System Alerts', icon: <Bell size={16} /> },
    { id: 'preferences', label: 'Alert Preferences', icon: <Settings size={16} /> },
  ];

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <BellRing className="text-amber-500" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Notification & Communication Center</h1>
          <p className="text-sm text-slate-400">Operator alerts and notification channel preferences</p>
        </div>
      </div>

      <div className="flex border-b border-slate-700 overflow-x-auto shrink-0">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
              activeTab === t.id
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        {activeTab === 'operator' && <OperatorNotificationsPanel />}
        {activeTab === 'preferences' && <NotificationPreferencesPanel />}
      </div>
    </div>
  );
}

function OperatorNotificationsPanel() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', page],
    queryFn: () => fetchNotifications(page, 20),
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markNotificationAsRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (isLoading) return <div className="text-slate-400 p-4">Loading internal notifications...</div>;
  if (error) return <div className="text-red-400 p-4">Error loading notifications.</div>;
  if (!data) return null;

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex justify-between items-end mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Operator & System Alerts</h2>
          <p className="text-sm text-slate-400">Live platform notifications ({data.unreadCount} unread).</p>
        </div>
        <button
          onClick={() => markAllReadMutation.mutate()}
          disabled={markAllReadMutation.isPending || data.unreadCount === 0}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded border border-slate-700 disabled:opacity-50 transition-colors"
        >
          {markAllReadMutation.isPending ? 'Marking...' : 'Mark All as Read'}
        </button>
      </div>

      {data.items.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-8 text-center text-slate-500 flex flex-col items-center">
          <Bell size={48} className="mb-4 opacity-20" />
          <p>No active notifications.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((notif: PlatformNotification) => (
            <div
              key={notif.id}
              className={`p-4 rounded-xl border flex gap-4 ${
                notif.read ? 'bg-slate-900 border-slate-800' : 'bg-slate-800 border-slate-700 shadow-md'
              }`}
            >
              <div className="mt-1">
                <AlertTriangle className={notif.read ? 'text-slate-600' : 'text-amber-400'} size={20} />
              </div>

              <div className="flex-1">
                <div className="flex justify-between items-start mb-1">
                  <h3 className={`font-semibold ${notif.read ? 'text-slate-400' : 'text-slate-100'}`}>{notif.title}</h3>
                  <span className="text-xs text-slate-500 whitespace-nowrap ml-4 flex items-center gap-1">
                    <Clock size={12} />
                    {new Date(notif.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className={`text-sm ${notif.read ? 'text-slate-500' : 'text-slate-300'}`}>{notif.message}</p>
              </div>

              {!notif.read && (
                <button
                  onClick={() => markReadMutation.mutate(notif.id)}
                  disabled={markReadMutation.isPending}
                  className="self-center p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-700/50 rounded-full transition-colors"
                  title="Mark as Read"
                >
                  <CheckCircle size={20} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-lg p-3">
          <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded text-sm text-slate-300 disabled:opacity-50">
            Previous
          </button>
          <span className="text-sm text-slate-500">Page {page + 1} of {data.totalPages}</span>
          <button disabled={page >= data.totalPages - 1} onClick={() => setPage(p => p + 1)} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded text-sm text-slate-300 disabled:opacity-50">
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function NotificationPreferencesPanel() {
  const queryClient = useQueryClient();
  const { data: prefs = [], isLoading } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: fetchNotificationPreferences,
  });

  const toggleMutation = useMutation({
    mutationFn: updateNotificationPreference,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-preferences'] }),
  });

  if (isLoading) return <div className="text-slate-400 p-4">Loading preferences...</div>;

  return (
    <div className="max-w-3xl space-y-3">
      {PREF_TYPES.map(item => {
        const saved = prefs.find(p => p.notificationType === item.type);
        const enabled = saved ? saved.enabled : true;
        return (
          <div key={item.type} className="bg-slate-900 border border-slate-700 rounded-xl p-4 flex justify-between items-center">
            <div>
              <div className="font-semibold text-slate-200">{item.label}</div>
              <div className="text-xs text-slate-400 mt-1">{item.desc}</div>
            </div>
            <button
              onClick={() =>
                toggleMutation.mutate({
                  notificationType: item.type,
                  enabled: !enabled,
                  channel: 'IN_APP',
                })
              }
              disabled={toggleMutation.isPending}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                enabled
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {enabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
