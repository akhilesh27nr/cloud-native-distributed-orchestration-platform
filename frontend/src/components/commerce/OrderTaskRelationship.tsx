import React from 'react';
import { Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import { LayoutList } from 'lucide-react';
import { StatusLight, type StatusColor } from '../ui/StatusLight';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

interface OrderTaskRelationshipProps {
  workflowData: any;
  isLoading: boolean;
  isError: boolean;
}

export function OrderTaskRelationship({ workflowData, isLoading, isError }: OrderTaskRelationshipProps) {
  const navigate = useNavigate();

  if (isLoading || isError || !workflowData || !workflowData.taskExecutions || workflowData.taskExecutions.length === 0) {
    return null;
  }

  const tasks = workflowData.taskExecutions;

  const getStatusColor = (status: string): StatusColor => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED':
      case 'CANCELLED': return 'error';
      case 'RUNNING': return 'active';
      case 'QUEUED': return 'warning';
      default: return 'default';
    }
  };

  const handleTaskClick = (taskId: string) => {
    navigate(`/orchestration/tasks/${taskId}`);
  };

  return (
    <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <LayoutList size={20} color="var(--primary-color)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>Associated Tasks</Typography>
      </Box>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Task Definition</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Worker / Assignment</TableCell>
              <TableCell align="right">Started</TableCell>
              <TableCell align="right">Completed</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tasks.map((task: any) => (
              <TableRow 
                key={task.executionId} 
                hover 
                onClick={() => handleTaskClick(task.executionId)}
                sx={{ cursor: 'pointer', '&:last-child td, &:last-child th': { border: 0 } }}
              >
                <TableCell sx={{ fontWeight: 500 }}>{task.taskKey}</TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <StatusLight status={getStatusColor(task.status)} pulse={task.status === 'RUNNING'} />
                    <Typography variant="caption">{task.status}</Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  {task.assignedWorkerId ? (
                    <Chip label={task.assignedWorkerId.substring(0, 8)} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                  ) : (
                    <Typography variant="caption" color="text.disabled">Unassigned</Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  <Typography variant="caption" color="text.secondary">
                    {task.startTime ? new Date(task.startTime).toLocaleTimeString() : '-'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="caption" color="text.secondary">
                    {task.endTime ? new Date(task.endTime).toLocaleTimeString() : '-'}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
