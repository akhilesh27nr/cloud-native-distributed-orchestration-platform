import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableRow, Chip, Link, Typography, Box } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { DashboardSection } from './DashboardSection';
import { List } from 'lucide-react';
import { formatDateTime, formatAge } from '../../utils/formatters';
import { RefreshButton } from '../ui/RefreshButton';
import { useQueryClient } from '@tanstack/react-query';

interface Props {
  statusFilter?: string;
}

export function DashboardWorkflows({ statusFilter }: Props) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, isError, error } = useWorkflowExecutions({ 
    size: 5, 
    sort: 'startedAt,desc',
    ...(statusFilter && { status: statusFilter })
  });

  const workflows = data?.items || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED': return 'success';
      case 'FAILED': return 'error';
      case 'RUNNING': return 'primary';
      case 'PAUSED': return 'warning';
      case 'CANCELLED': return 'default';
      default: return 'default';
    }
  };

  const getDuration = (startedAt?: string, completedAt?: string) => {
    if (!startedAt) return 'Unknown';
    if (!completedAt) return 'In Progress';
    return formatAge(startedAt, completedAt);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['workflow-executions'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  return (
    <DashboardSection
      title="Recent Workflows"
      icon={<List size={20} />}
      isLoading={isLoading}
      isError={isError}
      error={error}
      isEmpty={workflows.length === 0}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Execution ID</TableCell>
              <TableCell>Workflow Name</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Started At</TableCell>
              <TableCell>Duration</TableCell>
              <TableCell>Context</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workflows.map((wf: any) => (
              <TableRow key={wf.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/orchestration/workflows/${wf.id}`}>
                    {wf.id.substring(0, 8)}...
                  </Link>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{wf.workflowVersion?.workflowDefinition?.key || 'Unknown'}</Typography>
                </TableCell>
                <TableCell>
                  <Chip 
                    label={wf.status} 
                    size="small" 
                    color={getStatusColor(wf.status) as any} 
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{formatDateTime(wf.startedAt)}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {getDuration(wf.startedAt, wf.completedAt)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" sx={{ display: 'block' }}>T: {wf.tenantId}</Typography>
                  <Typography variant="caption" sx={{ display: 'block' }}>NS: {wf.namespaceId}</Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </DashboardSection>
  );
}
