import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchBackups, triggerBackup } from '../../api/backups';
import { HardDrive, Cloud, ShieldCheck, Play, RefreshCw, AlertCircle } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';

export function BackupRecoveryPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['backups'],
    queryFn: () => fetchBackups(0, 20),
    refetchInterval: 5000,
  });

  const backupMutation = useMutation({
    mutationFn: triggerBackup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
    },
  });

  const backups = data?.items || [];
  const latestBackup = backups.length > 0 ? backups[0] : null;

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <HardDrive className="text-blue-400" size={28} />
            <h1 className="text-2xl font-bold">Backup & Disaster Recovery</h1>
          </div>
          <button 
            onClick={() => backupMutation.mutate()}
            disabled={backupMutation.isPending || latestBackup?.status === 'IN_PROGRESS'}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {backupMutation.isPending || latestBackup?.status === 'IN_PROGRESS' ? (
              <><RefreshCw size={18} className="animate-spin" /> In Progress...</>
            ) : (
              <><Play size={18} /> Trigger Manual Backup</>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <ShieldCheck size={18} className="text-emerald-500" />
              <h3 className="font-semibold text-sm">System Health</h3>
            </div>
            <p className="text-2xl font-bold text-emerald-400">PROTECTED</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <Cloud size={18} className="text-blue-500" />
              <h3 className="font-semibold text-sm">Storage Target</h3>
            </div>
            <p className="text-lg font-bold text-slate-200">s3://platform-backups</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <RefreshCw size={18} className="text-purple-500" />
              <h3 className="font-semibold text-sm">Last Backup</h3>
            </div>
            <p className="text-lg font-bold text-slate-200">
              {latestBackup && latestBackup.status === 'COMPLETED' ? new Date(latestBackup.completedAt).toLocaleString() : 'N/A'}
            </p>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-slate-400">
              <HardDrive size={18} className="text-amber-500" />
              <h3 className="font-semibold text-sm">Next Scheduled</h3>
            </div>
            <p className="text-lg font-bold text-slate-200">
              {data?.nextScheduledBackup ? new Date(data.nextScheduledBackup).toLocaleString() : 'Loading...'}
            </p>
          </div>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold">Backup History</h2>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {isLoading ? (
              <div className="text-center text-slate-500 py-8">Loading history...</div>
            ) : backups.length === 0 ? (
              <div className="text-center text-slate-500 py-8">No backups found.</div>
            ) : (
              <table className="w-full text-left text-sm text-slate-400">
                <thead className="text-xs text-slate-300 uppercase bg-slate-900 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3">Job ID</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Started At</th>
                    <th className="px-4 py-3">Location</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map(backup => (
                    <tr key={backup.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-mono text-cyan-400 text-xs">{backup.id.substring(0, 8)}...</td>
                      <td className="px-4 py-3 text-slate-300">{backup.jobType}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          backup.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' :
                          backup.status === 'IN_PROGRESS' ? 'bg-amber-500/20 text-amber-400 animate-pulse' :
                          'bg-rose-500/20 text-rose-400'
                        }`}>
                          {backup.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">{backup.sizeBytes ? `${(backup.sizeBytes / 1024 / 1024).toFixed(2)} MB` : '-'}</td>
                      <td className="px-4 py-3 text-xs">{new Date(backup.startedAt).toLocaleString()}</td>
                      <td className="px-4 py-3 font-mono text-xs truncate max-w-[200px]" title={backup.storageLocation}>
                        {backup.storageLocation || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
