import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableRow, Chip, Link, Typography, Box } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTaskExecutions } from '../../api/hooks/useTasks';
import { DashboardSection } from './DashboardSection';
import { Activity } from 'lucide-react';
import { formatDateTime, formatAge } from '../../utils/formatters';
import { RefreshButton } from '../ui/RefreshButton';
import { useQueryClient } from '@tanstack/react-query';

interface Props {
  statusFilter?: string;
}

export function DashboardTasks({ statusFilter }: Props) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, isError, error } = useTaskExecutions({ 
    size: 5, 
    sort: 'startedAt,desc',
    ...(statusFilter && { status: statusFilter })
  });

  const tasks = data?.items || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED': return 'error';
      case 'RUNNING': return 'primary';
      case 'QUEUED': return 'warning';
      default: return 'default';
    }
  };

  const getDuration = (startedAt?: string, completedAt?: string) => {
    if (!startedAt) return 'Unknown';
    if (!completedAt) return 'In Progress';
    return formatAge(startedAt, completedAt);
  };

  const getPriorityColor = (priority: number) => {
    if (priority >= 80) return 'error';
    if (priority >= 50) return 'warning';
    return 'default';
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['task-executions'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  return (
    <DashboardSection
      title="Recent Tasks"
      icon={<Activity size={20} />}
      isLoading={isLoading}
      isError={isError}
      error={error}
      isEmpty={tasks.length === 0}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Execution ID</TableCell>
              <TableCell>Task Key</TableCell>
              <TableCell>Workflow</TableCell>
              <TableCell>Worker</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Started At</TableCell>
              <TableCell>Duration</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tasks.map((task: any) => (
              <TableRow key={task.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/operations/task-executions/${task.id}`}>
                    {task.id.substring(0, 8)}...
                  </Link>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{task.taskVersion?.taskDefinition?.taskKey || 'Unknown'}</Typography>
                </TableCell>
                <TableCell>
                  {task.workflowExecutionId ? (
                    <Link component={RouterLink} to={`/orchestration/workflows/${task.workflowExecutionId}`} color="inherit">
                      {task.workflowExecutionId.substring(0, 8)}
                    </Link>
                  ) : (
                    <Typography variant="caption" color="text.secondary">N/A</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {task.workerId ? (
                    <Link component={RouterLink} to={`/operations/workers/${task.workerId}`} color="inherit">
                      {task.workerId.substring(0, 8)}
                    </Link>
                  ) : (
                    <Typography variant="caption" color="text.secondary">N/A</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {task.priority !== undefined ? (
                    <Chip 
                      label={`P${task.priority}`} 
                      size="small" 
                      color={getPriorityColor(task.priority) as any} 
                      sx={{ height: 20, fontSize: '0.7rem' }} 
                    />
                  ) : (
                    <Typography variant="caption" color="text.secondary">-</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Chip 
                      label={task.status} 
                      size="small" 
                      color={getStatusColor(task.status) as any} 
                    />
                    {task.status === 'FAILED' && task.errorMessage && (
                      <Typography variant="caption" color="error.main" sx={{ display: 'block', maxWidth: 120, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {task.errorMessage}
                      </Typography>
                    )}
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{formatDateTime(task.startedAt)}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {getDuration(task.startedAt, task.completedAt)}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </DashboardSection>
  );
}
