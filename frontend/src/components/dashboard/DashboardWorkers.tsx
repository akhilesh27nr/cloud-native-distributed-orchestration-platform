import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableRow, Chip, Typography, Box, Link } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useWorkers } from '../../api/hooks/useWorkers';
import { DashboardSection } from './DashboardSection';
import { Server } from 'lucide-react';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { RefreshButton } from '../ui/RefreshButton';
import { useQueryClient } from '@tanstack/react-query';

interface Props {
  statusFilter?: string;
}

export function DashboardWorkers({ statusFilter }: Props) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, isError, error } = useWorkers({ 
    size: 5,
    ...(statusFilter && { status: statusFilter })
  });

  const workers = data?.items || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ONLINE':
      case 'ACTIVE': return 'success';
      case 'BUSY':
      case 'DRAINING': return 'warning';
      case 'IDLE': return 'primary';
      case 'OFFLINE': return 'error';
      default: return 'default';
    }
  };

  const getHeartbeat = (lastHeartbeatAt?: string) => {
    if (!lastHeartbeatAt) return <Typography variant="caption" color="text.secondary">Unknown</Typography>;
    try {
      const date = new Date(lastHeartbeatAt);
      const isStale = Date.now() - date.getTime() > 120000; // 2 minutes
      return (
        <Typography variant="body2" color={isStale ? "error.main" : "text.secondary"}>
          {safeFormatDistanceToNow(date, 'Invalid Date')}
          {isStale && ' (Stale)'}
        </Typography>
      );
    } catch {
      return <Typography variant="caption" color="text.secondary">Invalid Date</Typography>;
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['workers'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  return (
    <DashboardSection
      title="Worker Fleet Activity"
      icon={<Server size={20} />}
      isLoading={isLoading}
      isError={isError}
      error={error}
      isEmpty={workers.length === 0}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Worker ID</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last Heartbeat</TableCell>
              <TableCell>Workload</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workers.map((worker: any) => (
              <TableRow key={worker.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/infrastructure/workers`} sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {worker.instanceName || worker.workerKey || worker.workerId || worker.id}
                  </Link>
                </TableCell>
                <TableCell>
                  <Chip 
                    label={worker.status} 
                    size="small" 
                    color={getStatusColor(worker.status) as any} 
                  />
                </TableCell>
                <TableCell>
                  {getHeartbeat(worker.lastHeartbeatAt)}
                </TableCell>
                <TableCell>
                  {(worker.maxConcurrency ?? worker.maxConcurrentTasks) !== undefined ? (
                    <Typography variant="body2">
                      {worker.activeExecutionCount ?? worker.activeTasks ?? 0} / {worker.maxConcurrency ?? worker.maxConcurrentTasks}
                    </Typography>
                  ) : (
                    <Typography variant="caption" color="text.secondary">N/A</Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </DashboardSection>
  );
}
