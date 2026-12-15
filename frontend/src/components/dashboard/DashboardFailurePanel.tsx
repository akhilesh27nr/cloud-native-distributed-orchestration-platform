import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableRow, Link, Typography, Box, Skeleton } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { useTaskExecutions } from '../../api/hooks/useTasks';
import { DashboardSection } from './DashboardSection';
import { AlertCircle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';
import { RefreshButton } from '../ui/RefreshButton';
import { useQueryClient } from '@tanstack/react-query';

export function DashboardFailurePanel() {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch recent failed workflows and tasks
  const { data: wfData, isLoading: isLoadingWf, isError: isErrorWf, error: wfError } = useWorkflowExecutions({ 
    status: 'FAILED',
    size: 5,
    sort: 'completedAt,desc'
  });

  const { data: taskData, isLoading: isLoadingTask, isError: isErrorTask, error: taskError } = useTaskExecutions({ 
    status: 'FAILED',
    size: 5,
    sort: 'completedAt,desc'
  });

  const isLoading = isLoadingWf || isLoadingTask;
  const isError = isErrorWf || isErrorTask;
  const error = wfError || taskError;

  // Consolidate failures
  const failedWfs = (wfData?.items || []).map((wf: any) => ({
    id: wf.id,
    type: 'WORKFLOW',
    resourceName: wf.workflowVersion?.workflowDefinition?.key || 'Unknown Workflow',
    timestamp: wf.completedAt || wf.startedAt,
    errorSummary: wf.errorMessage || wf.statusDetail || 'Execution failed',
    link: `/orchestration/workflows/${wf.id}`
  }));

  const failedTasks = (taskData?.items || []).map((task: any) => ({
    id: task.id,
    type: 'TASK',
    resourceName: task.taskVersion?.taskDefinition?.taskKey || 'Unknown Task',
    timestamp: task.completedAt || task.startedAt,
    errorSummary: task.errorMessage || task.failureReason || 'Task execution failed',
    link: `/operations/task-executions/${task.id}`
  }));

  // Combine and sort by newest first
  const combinedFailures = [...failedWfs, ...failedTasks].sort((a, b) => {
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  }).slice(0, 5); // Take top 5 recent failures across both

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['workflow-executions'] }),
      queryClient.invalidateQueries({ queryKey: ['task-executions'] })
    ]);
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <Box sx={{ p: 2 }}>
          <Skeleton variant="rectangular" height={30} sx={{ mb: 1 }} />
          <Skeleton variant="rectangular" height={30} sx={{ mb: 1 }} />
          <Skeleton variant="rectangular" height={30} />
        </Box>
      );
    }

    if (combinedFailures.length === 0) {
      return (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <Typography color="text.secondary">No recent operations failures detected.</Typography>
        </Box>
      );
    }

    return (
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Resource</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Error Summary</TableCell>
              <TableCell>Timestamp</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {combinedFailures.map((failure: any) => (
              <TableRow key={`${failure.type}-${failure.id}`} hover>
                <TableCell>
                  <Link component={RouterLink} to={failure.link} sx={{ fontWeight: 500 }}>
                    {failure.resourceName}
                  </Link>
                  <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
                    {failure.id.substring(0, 8)}...
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" sx={{ px: 1, py: 0.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                    {failure.type}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="error.main" sx={{ 
                    maxWidth: 200, 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis' 
                  }}>
                    {failure.errorSummary}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{formatDateTime(failure.timestamp)}</Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    );
  };

  return (
    <DashboardSection
      title="Recent Operations Failures"
      icon={<AlertCircle size={20} />}
      isLoading={false} // Handled custom
      isError={isError}
      error={error}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      {renderContent()}
    </DashboardSection>
  );
}
