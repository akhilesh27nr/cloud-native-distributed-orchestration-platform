import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchMyPreferences, updateTheme, updateLayout, updateFavorites, updateKpis, resetPreferences } from '../../api/scalability';

import { Settings, LayoutTemplate, Palette, Star, BarChart, RotateCcw, Check } from 'lucide-react';

export function DashboardCustomizationPage() {
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState('');

  const { data: pref, isLoading } = useQuery({
    queryKey: ['dashboard-preferences'],
    queryFn: fetchMyPreferences,
  });

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const themeMutation = useMutation({ mutationFn: updateTheme, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['dashboard-preferences'] }); showSuccess('Theme updated'); } });
  const layoutMutation = useMutation({ mutationFn: updateLayout, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['dashboard-preferences'] }); showSuccess('Layout saved'); } });
  const kpiMutation = useMutation({ mutationFn: updateKpis, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['dashboard-preferences'] }); showSuccess('KPIs updated'); } });
  const resetMutation = useMutation({ mutationFn: resetPreferences, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['dashboard-preferences'] }); showSuccess('Preferences reset to default'); } });

  const theme = pref?.theme || 'dark';
  const layout = pref?.widgetLayoutJson || '{"grid": "3x3"}';
  const kpis = pref?.customKpisJson || '["workflows", "tasks"]';

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Settings className="text-orange-400" size={28} />
          <div>
            <h1 className="text-2xl font-bold">Dashboard Customization</h1>
            <p className="text-sm text-slate-400">Personalize your enterprise operations view</p>
          </div>
        </div>
        {successMsg && (
          <div className="flex items-center gap-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-lg text-sm font-bold">
            <Check size={16} /> {successMsg}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-center text-slate-500 py-12">Loading preferences...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Theme Settings */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
            <h2 className="font-semibold flex items-center gap-2 mb-4"><Palette size={18} className="text-pink-400" /> Color Theme</h2>
            <div className="flex gap-4">
              {(['dark', 'light', 'system'] as const).map(t => (
                <button key={t} onClick={() => themeMutation.mutate(t)}
                  className={`flex-1 py-3 rounded-lg border-2 font-semibold capitalize transition-all ${theme === t ? 'border-orange-500 bg-orange-500/10 text-orange-400' : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Layout Settings */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
            <h2 className="font-semibold flex items-center gap-2 mb-4"><LayoutTemplate size={18} className="text-blue-400" /> Widget Layout (JSON)</h2>
            <textarea
              className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-slate-200 font-mono text-sm h-24 mb-3"
              defaultValue={layout}
              id="layoutInput"
            />
            <button onClick={() => {
              const val = (document.getElementById('layoutInput') as HTMLTextAreaElement).value;
              layoutMutation.mutate(val);
            }} className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm font-semibold w-full">Save Layout Configuration</button>
          </div>

          {/* Custom KPIs */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
            <h2 className="font-semibold flex items-center gap-2 mb-4"><BarChart size={18} className="text-emerald-400" /> Custom Dashboard KPIs</h2>
            <p className="text-sm text-slate-400 mb-3">Select which KPIs appear on your main command center.</p>
            <div className="space-y-2 mb-4">
              {['workflows', 'tasks', 'workers', 'costs', 'latency', 'queues'].map(kpi => {
                const isSelected = kpis.includes(kpi);
                return (
                  <label key={kpi} className="flex items-center gap-2 text-sm text-slate-300">
                    <input type="checkbox" checked={isSelected} className="rounded border-slate-600 bg-slate-900"
                      onChange={() => {
                        let parsed = [];
                        try { parsed = JSON.parse(kpis); } catch (e) {}
                        if (isSelected) parsed = parsed.filter((x: string) => x !== kpi);
                        else parsed.push(kpi);
                        kpiMutation.mutate(JSON.stringify(parsed));
                      }} />
                    {kpi.toUpperCase()}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Reset */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col justify-center items-center text-center">
            <RotateCcw size={32} className="text-rose-400 mb-3" />
            <h2 className="font-semibold mb-2">Reset Preferences</h2>
            <p className="text-sm text-slate-400 mb-4">Restore all dashboard settings to their factory defaults. This action cannot be undone.</p>
            <button onClick={() => { if (confirm('Are you sure?')) resetMutation.mutate(); }} className="bg-rose-600 hover:bg-rose-700 px-4 py-2 rounded-lg text-sm font-semibold w-full max-w-xs">
              Reset to Defaults
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
