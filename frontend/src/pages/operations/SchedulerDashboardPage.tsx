import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchSchedules, toggleSchedule, deleteSchedule } from '../../api/schedules';

import { CalendarClock, Plus, Trash2, Power, PowerOff } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { useAppStore } from '../../hooks/useAppStore';

export function SchedulerDashboardPage() {
  const queryClient = useQueryClient();
  const { namespaceId } = useAppStore();
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ['schedules', namespaceId, page],
    queryFn: () => {
      if (!namespaceId) return { items: [], totalItems: 0, totalPages: 0 };
      return fetchSchedules(namespaceId, page, 20);
    },
    enabled: !!namespaceId,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string, enabled: boolean }) => toggleSchedule(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedules'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSchedule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedules'] });
    },
  });

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'OPERATOR']}>
      <div className="flex flex-col h-full gap-6 text-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CalendarClock className="text-pink-400" size={28} />
            <h1 className="text-2xl font-bold">Scheduler Dashboard</h1>
          </div>
          <button 
            className="bg-pink-600 hover:bg-pink-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2"
          >
            <Plus size={18} /> New Schedule
          </button>
        </div>

        <div className="flex-1 border border-slate-700 bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
            <h2 className="font-semibold flex items-center gap-2">
              <CalendarClock size={18} /> Active Schedules
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
            {!namespaceId ? (
              <div className="text-center text-amber-500 py-8">Please select a namespace first.</div>
            ) : isLoading ? (
              <div className="text-center text-slate-500 py-8">Loading schedules...</div>
            ) : data?.items.length === 0 ? (
              <div className="text-center text-slate-500 py-8">No schedules configured.</div>
            ) : (
              <table className="w-full text-left text-sm text-slate-400">
                <thead className="text-xs text-slate-300 uppercase bg-slate-900/50">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Target</th>
                    <th className="px-4 py-3">Schedule (Cron)</th>
                    <th className="px-4 py-3">Next Fire</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 rounded-tr-lg">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((schedule: any) => (
                    <tr key={schedule.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-200">{schedule.targetType}</div>
                        <div className="text-xs font-mono text-slate-500">{schedule.targetDefinitionId.substring(0,8)}...</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-pink-400">{schedule.cronExpression || 'N/A'}</div>
                        <div className="text-xs text-slate-500">{schedule.timeZone}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {schedule.nextFireAt ? new Date(schedule.nextFireAt).toLocaleString() : 'Not scheduled'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          schedule.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {schedule.enabled ? 'ENABLED' : 'PAUSED'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button 
                            onClick={() => toggleMutation.mutate({ id: schedule.id, enabled: !schedule.enabled })} 
                            className={`p-1 rounded ${schedule.enabled ? 'text-amber-400 hover:bg-amber-400/20' : 'text-emerald-400 hover:bg-emerald-400/20'}`}
                            title={schedule.enabled ? 'Pause' : 'Resume'}
                          >
                            {schedule.enabled ? <PowerOff size={16}/> : <Power size={16}/>}
                          </button>
                          <button 
                            onClick={() => deleteMutation.mutate(schedule.id)} 
                            className="p-1 text-rose-400 hover:bg-rose-400/20 rounded" 
                            title="Delete"
                          >
                            <Trash2 size={16}/>
                          </button>
                        </div>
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
