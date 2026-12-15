import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchActiveSessions, revokeSession } from '../../api/security';
import type { UserSessionRepresentation } from '../../api/security';
import { ShieldAlert, Trash2, Clock, MonitorSmartphone, XCircle, Activity } from 'lucide-react';
import { safeFormatDistanceToNow } from '../../utils/formatters';

export const SessionManagementPanel: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: sessions, isLoading, isError } = useQuery({
    queryKey: ['security', 'sessions'],
    queryFn: fetchActiveSessions,
    retry: false // Important to stop retrying if unauthorized
  });

  const revokeMutation = useMutation({
    mutationFn: revokeSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['security', 'sessions'] });
    }
  });

  if (isError) {
    return (
      <div className="flex flex-col justify-center items-center h-64 border border-rose-900/50 rounded-lg bg-rose-900/10 text-rose-400 p-8 text-center">
        <ShieldAlert size={48} className="mb-4 opacity-50 text-rose-500" />
        <h3 className="text-lg font-semibold mb-2">Insufficient Privileges</h3>
        <p className="text-sm opacity-80">
          You do not have the required role (PLATFORM_ADMIN) to view active sessions.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64 border border-zinc-800 rounded-lg bg-zinc-900/30">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/30">
      <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-800/50 flex justify-between items-center">
        <h3 className="font-semibold text-zinc-200">Active User Sessions</h3>
        <span className="px-2 py-1 bg-indigo-500/20 text-indigo-400 rounded text-xs font-bold border border-indigo-500/30">
          {sessions?.length || 0} ACTIVE
        </span>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-zinc-800/30 text-zinc-400 uppercase text-xs">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">IP Address</th>
              <th className="px-4 py-3 font-medium">Clients</th>
              <th className="px-4 py-3 font-medium">Started</th>
              <th className="px-4 py-3 font-medium">Last Access</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {sessions?.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No active sessions found.
                </td>
              </tr>
            ) : (
              sessions?.map((session) => (
                <tr key={session.id} className="hover:bg-zinc-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex flex-col">
                      <span className="text-zinc-200 font-medium">{session.username}</span>
                      <span className="text-xs text-zinc-500 font-mono">{session.userId}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center space-x-2 text-zinc-300">
                      <MonitorSmartphone size={14} className="text-zinc-500" />
                      <span className="font-mono">{session.ipAddress}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-300 text-xs">
                    {session.clients && Object.values(session.clients).join(', ')}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">
                    <div className="flex items-center space-x-2">
                      <Clock size={14} />
                      <span>{safeFormatDistanceToNow(session.start, '-')}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-400">
                    <div className="flex items-center space-x-2">
                      <Activity size={14} />
                      <span>{safeFormatDistanceToNow(session.lastAccess, '-')}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => {
                        if (confirm(`Are you sure you want to revoke the session for ${session.username}?`)) {
                          revokeMutation.mutate(session.id);
                        }
                      }}
                      disabled={revokeMutation.isPending}
                      className="inline-flex items-center space-x-1 px-3 py-1 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 rounded text-xs transition-colors disabled:opacity-50"
                      title="Revoke Session"
                    >
                      <XCircle size={14} />
                      <span>Revoke</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
