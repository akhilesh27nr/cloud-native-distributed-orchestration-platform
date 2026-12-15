import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAlerts, type PlatformAlert } from '../../api/analytics';
import { ShieldAlert } from 'lucide-react';
import { AlertTable } from '../../components/observability/AlertTable';
import { AlertDetailView } from '../../components/observability/AlertDetailView';

export function AlertCenterPage() {
  const [page, setPage] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState<PlatformAlert | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['alerts', page],
    queryFn: () => fetchAlerts(page, 20),
    refetchInterval: 15000
  });

  const alerts = data?.items || [];
  const totalPages = data?.totalPages || 0;

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 relative overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldAlert className="text-rose-400" size={28} />
          <h1 className="text-2xl font-bold">Alert Center</h1>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <AlertTable 
          alerts={alerts} 
          isLoading={isLoading} 
          page={page} 
          totalPages={totalPages} 
          onPageChange={setPage}
          onSelectAlert={setSelectedAlert}
        />
        
        {/* Overlay backdrop when panel is open */}
        {selectedAlert && (
          <div 
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm z-10" 
            onClick={() => setSelectedAlert(null)}
          />
        )}
        
        <AlertDetailView alert={selectedAlert} onClose={() => setSelectedAlert(null)} />
      </div>
    </div>
  );
}
