import React, { useState } from 'react';
import { Box, Typography, Chip, Skeleton, Divider } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { Activity } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { useTaskExecutions } from '../../api/hooks/useTasks';
import { useWorkers } from '../../api/hooks/useWorkers';
import { useNavigate } from 'react-router-dom';

export function DashboardOperationsOverview() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Use size: 1 to efficiently grab totalItems from backend pagination metadata
  const { data: runningWorkflows, isLoading: isLoadingWf } = useWorkflowExecutions({ status: 'RUNNING', size: 1 });
  const { data: failedWorkflows, isLoading: isLoadingFailWf } = useWorkflowExecutions({ status: 'FAILED', size: 1 });
  const { data: runningTasks, isLoading: isLoadingTasks } = useTaskExecutions({ status: 'RUNNING', size: 1 });
  const { data: failedTasks, isLoading: isLoadingFailTasks } = useTaskExecutions({ status: 'FAILED', size: 1 });
  const { data: workersList, isLoading: isLoadingWorkers } = useWorkers({ size: 100 });

  const activeWorkers = workersList?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'FULL'].includes(w.status)).length || 0;
  const wfCount = runningWorkflows?.totalItems || 0;
  const taskCount = runningTasks?.totalItems || 0;
  const failureCount = (failedWorkflows?.totalItems || 0) + (failedTasks?.totalItems || 0);

  const isLoading = isLoadingWf || isLoadingTasks || isLoadingWorkers || isLoadingFailWf || isLoadingFailTasks;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['workflow-executions'] }),
      queryClient.invalidateQueries({ queryKey: ['task-executions'] }),
      queryClient.invalidateQueries({ queryKey: ['workers'] })
    ]);
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <Box sx={{ p: 2 }}>
          <Skeleton variant="text" height={30} width="80%" />
          <Skeleton variant="text" height={30} width="60%" />
          <Skeleton variant="text" height={30} width="70%" />
        </Box>
      );
    }

    return (
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body1">
          Currently, there are <Box component="span" sx={{ fontWeight: 'bold' }}>{wfCount}</Box> workflows orchestrating <Box component="span" sx={{ fontWeight: 'bold' }}>{taskCount}</Box> running tasks.
        </Typography>
        <Divider />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary">Worker Fleet Activity:</Typography>
          <Chip label={`${activeWorkers} Active`} color={activeWorkers > 0 ? "primary" : "default"} size="small" />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary">Recent Operations Failures:</Typography>
          <Chip 
            label={`${failureCount} Failures`} 
            color={failureCount > 0 ? "error" : "success"} 
            size="small" 
            onClick={() => navigate('/orchestration/workflows?status=FAILED')}
            sx={{ cursor: 'pointer' }}
          />
        </Box>
      </Box>
    );
  };

  return (
    <DashboardSection
      title="Live Operations Overview"
      icon={<Activity size={20} />}
      isLoading={false} // Custom loading state inside content
      isError={false}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      {renderContent()}
    </DashboardSection>
  );
}
