import React, { useState } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DashboardSection } from './DashboardSection';
import { Activity } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';
import { useTaskExecutions } from '../../api/hooks/useTasks';

export function DashboardTaskSummary() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // We fetch size: 1 to get the backend's reliable totalItems from pagination meta
  const { data: runningData, isLoading: loadRun, isError: errRun } = useTaskExecutions({ status: 'RUNNING', size: 1 });
  const { data: queuedData, isLoading: loadQue, isError: errQue } = useTaskExecutions({ status: 'QUEUED', size: 1 });
  const { data: completedData, isLoading: loadComp, isError: errComp } = useTaskExecutions({ status: 'COMPLETED', size: 1 });
  const { data: failedData, isLoading: loadFail, isError: errFail } = useTaskExecutions({ status: 'FAILED', size: 1 });
  
  const isLoading = loadRun || loadComp || loadFail || loadQue;
  const isError = errRun || errComp || errFail || errQue;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['task-executions'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const handleNavigate = (status: string) => {
    navigate(`/operations/task-executions?status=${status}`);
  };

  const SummaryItem = ({ label, count, color, status }: { label: string, count?: number, color: any, status: string }) => (
    <Box 
      onClick={() => handleNavigate(status)}
      sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        p: 1.5,
        borderRadius: 1,
        cursor: 'pointer',
        '&:hover': { bgcolor: 'action.hover' },
        borderBottom: '1px solid var(--border-color)'
      }}
    >
      <Chip label={label} size="small" color={color} />
      <Typography variant="h6" sx={{ fontWeight: 600 }}>{count ?? 0}</Typography>
    </Box>
  );

  return (
    <DashboardSection
      title="Live Task Summary"
      icon={<Activity size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
        <SummaryItem label="RUNNING" status="RUNNING" count={runningData?.totalItems} color="primary" />
        <SummaryItem label="QUEUED" status="QUEUED" count={queuedData?.totalItems} color="warning" />
        <SummaryItem label="COMPLETED" status="COMPLETED" count={completedData?.totalItems} color="success" />
        <SummaryItem label="FAILED" status="FAILED" count={failedData?.totalItems} color="error" />
      </Box>
    </DashboardSection>
  );
}
