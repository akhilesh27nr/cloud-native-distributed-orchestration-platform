import React, { useState } from 'react';
import { 
  Box, 
  Typography, 
  Button, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow, 
  Paper, 
  Card,
  IconButton,
  TablePagination,
  Alert,
  CircularProgress
} from '@mui/material';
import { Plus, Play, Eye } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { triggerTaskRun } from '../api/tasks';
import { useTaskDefinitions } from '../api/hooks/useTaskDefinitions';
import { useAppStore } from '../hooks/useAppStore';
import { useNotificationStore } from '../hooks/useNotificationStore';
import { TableEmptyState } from '../components/layout/TableEmptyState';
import { PageContainer } from '../components/layout/PageContainer';

export function TaskDefinitionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { namespaceId } = useAppStore();
  
  const { addNotification } = useNotificationStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get('page') || '0', 10);
  const size = parseInt(searchParams.get('size') || '20', 10);

  const { data, isLoading, isError, error } = useTaskDefinitions({
    namespaceId,
    page,
    size,
  });

  const runMutation = useMutation({
    mutationFn: (taskId: string) => triggerTaskRun(taskId),
    onSuccess: () => {
      addNotification({ type: 'success', message: 'Task execution triggered successfully.' });
      queryClient.invalidateQueries({ queryKey: ['tasks', namespaceId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', namespaceId] });
    }
  });

  const content = data?.items || [];

  const handlePageChange = (_: unknown, newPage: number) => {
    setSearchParams(prev => { prev.set('page', newPage.toString()); return prev; });
  };

  const handleRowsPerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams(prev => { 
      prev.set('size', event.target.value); 
      prev.set('page', '0');
      return prev; 
    });
  };

  if (!namespaceId) {
    return (
      <PageContainer>
        <Alert severity="warning">No namespace selected.</Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Task Definitions</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button startIcon={<Plus size={16} />} variant="contained" color="primary">
            New Definition
          </Button>
        </Box>
      </Box>

      {isError && (
        <Alert severity="error" sx={{ mb: 3 }}>Failed to load task definitions. {(error as any)?.message}</Alert>
      )}

      <Card sx={{ borderRadius: 2 }}>
        <TableContainer>
          <Table sx={{ minWidth: 650 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Key</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Created At</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={30} />
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && content.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 0 }}>
                    <TableEmptyState message="No task definitions found." />
                  </TableCell>
                </TableRow>
              )}
              {content.map((task: any) => (
                <TableRow key={task.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{task.taskKey}</TableCell>
                  <TableCell>{task.name}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{task.description}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{new Date(task.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" title="Trigger Execution" onClick={() => runMutation.mutate(task.id)} sx={{ mr: 1, color: 'primary.main' }}>
                      <Play size={18} />
                    </IconButton>
                    <IconButton size="small" onClick={() => navigate(`/task-definitions/${task.id}`)}>
                      <Eye size={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {data && (
          <TablePagination
            component="div"
            count={data.totalItems || 0}
            page={page}
            onPageChange={handlePageChange}
            rowsPerPage={size}
            onRowsPerPageChange={handleRowsPerPageChange}
            rowsPerPageOptions={[10, 20, 50, 100]}
          />
        )}
      </Card>

    </PageContainer>
  );
}
