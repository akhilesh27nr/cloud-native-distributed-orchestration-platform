import React, { useMemo } from 'react';
import { Box, Typography, LinearProgress, Alert, Tooltip } from '@mui/material';
import { Cpu } from 'lucide-react';
import { useWorkers } from '../../api/hooks/useWorkers';
import { DashboardSection } from './DashboardSection';
import { formatPercent } from '../../utils/formatters';

export function DashboardWorkerCapacity() {
  const { data, isLoading, isError, error, refetch, isFetching } = useWorkers({ size: 100 });
  const workers = data?.items || [];

  const capacityData = useMemo(() => {
    let totalWorkers = 0;
    let availableWorkers = 0;
    let busyWorkers = 0;
    let offlineWorkers = 0;
    let maxCapacity = 0;
    let activeTasks = 0;
    let supportsCapacity = false;

    workers.forEach((w: any) => {
      totalWorkers++;

      if (w.status === 'ONLINE' || w.status === 'ACTIVE' || w.status === 'IDLE') availableWorkers++;
      else if (w.status === 'BUSY' || w.status === 'FULL' || w.status === 'DRAINING') busyWorkers++;
      else if (w.status === 'OFFLINE') offlineWorkers++;

      const maxConc = w.maxConcurrency ?? w.maxConcurrentTasks;
      const activeExec = w.activeExecutionCount ?? w.activeTasks ?? 0;
      if (maxConc !== undefined) {
        supportsCapacity = true;
        maxCapacity += maxConc;
        activeTasks += activeExec;
      }
    });

    const utilization = maxCapacity > 0 ? (activeTasks / maxCapacity) * 100 : 0;
    const remainingCapacity = maxCapacity - activeTasks;

    return {
      totalWorkers,
      availableWorkers,
      busyWorkers,
      offlineWorkers,
      maxCapacity,
      activeTasks,
      remainingCapacity,
      utilization,
      supportsCapacity,
    };
  }, [workers]);

  return (
    <DashboardSection
      title="Worker Capacity & Utilization"
      icon={<Cpu size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={!isLoading && workers.length === 0}
      error={error as Error}
      onRefresh={refetch}
      isRefreshing={isFetching}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        
        {/* Workers Overview */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
          <Box sx={{ p: 1.5, bgcolor: 'background.paper', border: '1px solid var(--border-color)', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">Total</Typography>
            <Typography variant="h6">{capacityData.totalWorkers}</Typography>
          </Box>
          <Box sx={{ p: 1.5, bgcolor: 'background.paper', border: '1px solid var(--border-color)', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">Available</Typography>
            <Typography variant="h6" color="success.main">{capacityData.availableWorkers}</Typography>
          </Box>
          <Box sx={{ p: 1.5, bgcolor: 'background.paper', border: '1px solid var(--border-color)', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">Busy</Typography>
            <Typography variant="h6" color="warning.main">{capacityData.busyWorkers}</Typography>
          </Box>
          <Box sx={{ p: 1.5, bgcolor: 'background.paper', border: '1px solid var(--border-color)', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">Offline</Typography>
            <Typography variant="h6" color="error.main">{capacityData.offlineWorkers}</Typography>
          </Box>
        </Box>

        {/* Utilization View */}
        {capacityData.supportsCapacity ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Cluster Utilization</Typography>
              <Tooltip title={`Calculated: (Active Tasks [${capacityData.activeTasks}] / Max Concurrency [${capacityData.maxCapacity}]) * 100`}>
                <Typography variant="h6" color={capacityData.utilization > 85 ? 'error.main' : (capacityData.utilization > 60 ? 'warning.main' : 'success.main')}>
                  {formatPercent(capacityData.utilization)}
                </Typography>
              </Tooltip>
            </Box>
            <LinearProgress 
              variant="determinate" 
              value={Math.min(capacityData.utilization, 100)} 
              color={capacityData.utilization > 85 ? 'error' : (capacityData.utilization > 60 ? 'warning' : 'success')}
              sx={{ height: 8, borderRadius: 4 }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
              <Typography variant="caption" color="text.secondary">
                {capacityData.activeTasks} assigned tasks
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {capacityData.remainingCapacity} remaining capacity
              </Typography>
            </Box>
          </Box>
        ) : (
          <Alert severity="info" sx={{ mt: 1 }}>
            Worker capacity unavailable — backend does not currently expose max/current concurrency metrics on these workers.
          </Alert>
        )}
      </Box>
    </DashboardSection>
  );
}
