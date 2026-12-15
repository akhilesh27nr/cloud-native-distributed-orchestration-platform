import { useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, IconButton, Button, Alert, TablePagination, Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem, CircularProgress } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWorkflowExecutions } from '../api/hooks/useWorkflows';
import { useGlobalEvents } from '../hooks/useGlobalEvents';
import { RefreshCw, Play, Eye, Filter, Activity, Clock, CheckCircle, XCircle } from 'lucide-react';
import { TableEmptyState } from '../components/layout/TableEmptyState';
import { PageContainer } from '../components/layout/PageContainer';

import { useAppStore } from '../hooks/useAppStore';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { FilterBar } from '../components/ui/FilterBar';
import { RefreshButton } from '../components/ui/RefreshButton';
import { formatDateTime } from '../utils/formatters';

export function WorkflowExecutionsPage() {
  const navigate = useNavigate();
  const { namespaceId } = useAppStore();
  
  useGlobalEvents();

  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get('page') || '0', 10);
  const size = parseInt(searchParams.get('size') || '20', 10);
  const statusFilter = searchParams.get('status') || '';
  const [searchText, setSearchText] = useState('');
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState('');
  const [triggerInput, setTriggerInput] = useState('{}');
  const [triggering, setTriggering] = useState(false);

  const { data: wfDefs } = useQuery({
    queryKey: ['workflow-definitions', namespaceId],
    queryFn: async () => {
      const res = await apiClient.get('/workflows', { params: { namespaceId, size: 50 } });
      return res.data?.items || res.data || [];
    },
    enabled: !!namespaceId,
  });

  const handleTrigger = async () => {
    if (!selectedWorkflowId) return;
    setTriggering(true);
    try {
      await apiClient.post(`/workflows/${selectedWorkflowId}/executions`, { input: triggerInput });
      setTriggerOpen(false);
      refetch();
    } finally {
      setTriggering(false);
    }
  };

  const { data, isLoading, isError, error, refetch } = useWorkflowExecutions({
    namespaceId,
    page,
    size,
    status: statusFilter || undefined,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['dashboard-summary', namespaceId],
    queryFn: async () => {
      const response = await apiClient.get('/v1/dashboard/summary', { params: { namespaceId } });
      return response.data;
    },
    enabled: !!namespaceId,
    refetchInterval: 10000
  });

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

  const handleStatusChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams(prev => {
      if (event.target.value) prev.set('status', event.target.value);
      else prev.delete('status');
      prev.set('page', '0');
      return prev;
    });
  };

  if (!namespaceId) {
    return (
      <PageContainer>
        <Alert severity="warning">No namespace selected.</Alert>
        <Dialog open={triggerOpen} onClose={() => setTriggerOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Trigger Workflow Execution</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <TextField
            select
            label="Workflow Definition"
            value={selectedWorkflowId}
            onChange={(e) => setSelectedWorkflowId(e.target.value)}
            fullWidth
            size="small"
            sx={{ mt: 1 }}
          >
            {(wfDefs || []).map((w: any) => (
              <MenuItem key={w.id} value={w.id}>{w.name || w.key}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Input JSON"
            value={triggerInput}
            onChange={(e) => setTriggerInput(e.target.value)}
            multiline
            rows={4}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTriggerOpen(false)}>Cancel</Button>
          <Button onClick={handleTrigger} variant="contained" disabled={!selectedWorkflowId || triggering}>
            {triggering ? 'Triggering...' : 'Start Execution'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
    );
  }

  return (
    <PageContainer>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Workflow Executions</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton isRefetching={false} onRefresh={() => refetch()} />
          <Button startIcon={<Play size={16} />} variant="contained" color="primary" onClick={() => setTriggerOpen(true)}>
            Trigger Workflow
          </Button>
        </Box>
      </Box>


      {isError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load workflow executions. {(error as any)?.message}
        </Alert>
      ) : null}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mb: 3 }}>
        <Card sx={{ p: 2, bgcolor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <Activity size={18} color="#3b82f6" />
            <Typography variant="body2" color="text.secondary">Active Workflows</Typography>
          </Box>
          <Typography variant="h4">{summaryData?.activeWorkflows || 0}</Typography>
        </Card>
        <Card sx={{ p: 2, bgcolor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <XCircle size={18} color="#ef4444" />
            <Typography variant="body2" color="text.secondary">Failed Workflows</Typography>
          </Box>
          <Typography variant="h4">{summaryData?.failedWorkflows || 0}</Typography>
        </Card>
        <Card sx={{ p: 2, bgcolor: 'rgba(168, 85, 247, 0.1)', border: '1px solid rgba(168, 85, 247, 0.2)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <Clock size={18} color="#a855f7" />
            <Typography variant="body2" color="text.secondary">Active Tasks</Typography>
          </Box>
          <Typography variant="h4">{summaryData?.activeTasks || 0}</Typography>
        </Card>
        <Card sx={{ p: 2, bgcolor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <XCircle size={18} color="#ef4444" />
            <Typography variant="body2" color="text.secondary">Failed Tasks</Typography>
          </Box>
          <Typography variant="h4">{summaryData?.failedTasks || 0}</Typography>
        </Card>
      </Box>

      <FilterBar
        searchPlaceholder="Search workflows by ID or ref..."
        searchValue={searchText}
        onSearchChange={setSearchText}
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: [
              { value: 'RUNNING', label: 'RUNNING' },
              { value: 'SUCCEEDED', label: 'SUCCEEDED' },
              { value: 'FAILED', label: 'FAILED' },
              { value: 'CANCELLED', label: 'CANCELLED' },
            ]
          }
        ]}
        filterValues={{ status: statusFilter }}
        onFilterChange={(key, val) => {
          setSearchParams(prev => {
            if (val) prev.set(key, val);
            else prev.delete(key);
            prev.set('page', '0');
            return prev;
          });
        }}
        onClearFilters={() => {
          setSearchText('');
          setSearchParams(prev => {
            prev.delete('status');
            prev.set('page', '0');
            return prev;
          });
        }}
      />

      <Card className="glass-panel" sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        {/* Desktop Table View */}
        <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Execution ID</TableCell>
                <TableCell>Business Ref</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Started At</TableCell>
                <TableCell>Duration</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={30} />
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && (!data || data.items.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 0 }}>
                    <TableEmptyState message="No workflow executions found." />
                  </TableCell>
                </TableRow>
              )}
              {data && data.items.filter((exec: any) => !searchText || exec.id.toLowerCase().includes(searchText.toLowerCase()) || (exec.businessReference || '').toLowerCase().includes(searchText.toLowerCase())).map((exec: any) => (
                <TableRow key={exec.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{exec.id.substring(0, 8)}</TableCell>
                  <TableCell>
                    {exec.businessReference ? (
                      <Chip label={`Order: ${exec.businessReference}`} size="small" variant="outlined" color="primary" />
                    ) : (
                      <Typography variant="body2" color="text.secondary">-</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={exec.status} 
                      size="small" 
                      color={exec.status === 'SUCCEEDED' ? 'success' : exec.status === 'FAILED' ? 'error' : 'primary'} 
                      variant="outlined" 
                    />
                  </TableCell>
                  <TableCell>{formatDateTime(exec.startedAt)}</TableCell>
                  <TableCell>{exec.duration ? exec.duration : '-'}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => navigate(`/workflow-executions/${exec.id}`)}>
                      <Eye size={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Mobile Card View */}
        <Box sx={{ display: { xs: 'block', md: 'none' }, p: 2 }}>
          {isLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={30} />
            </Box>
          )}
          {!isLoading && (!data || data.items.length === 0) && !isError && (
            <TableEmptyState message="No workflow executions found." />
          )}
          {data && data.items.map((exec: any) => (
            <Card key={exec.id} sx={{ mb: 2, p: 2, bgcolor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontFamily: 'monospace' }}>{exec.id.substring(0, 8)}</Typography>
                <Chip 
                  label={exec.status} 
                  size="small" 
                  color={exec.status === 'SUCCEEDED' ? 'success' : exec.status === 'FAILED' ? 'error' : 'primary'} 
                  variant="outlined" 
                />
              </Box>
              <Typography variant="body2" sx={{ mb: 1 }}><strong>Ref:</strong> {exec.businessReference || '-'}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                Started: {formatDateTime(exec.startedAt)}
              </Typography>
              <Button 
                size="small" 
                variant="outlined" 
                fullWidth 
                sx={{ mt: 2 }}
                onClick={() => navigate(`/workflow-executions/${exec.id}`)}
              >
                View Details
              </Button>
            </Card>
          ))}
        </Box>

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
      <Dialog open={triggerOpen} onClose={() => setTriggerOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Trigger Workflow Execution</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <TextField
            select
            label="Workflow Definition"
            value={selectedWorkflowId}
            onChange={(e) => setSelectedWorkflowId(e.target.value)}
            fullWidth
            size="small"
            sx={{ mt: 1 }}
          >
            {(wfDefs || []).map((w: any) => (
              <MenuItem key={w.id} value={w.id}>{w.name || w.key}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Input JSON"
            value={triggerInput}
            onChange={(e) => setTriggerInput(e.target.value)}
            multiline
            rows={4}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTriggerOpen(false)}>Cancel</Button>
          <Button onClick={handleTrigger} variant="contained" disabled={!selectedWorkflowId || triggering}>
            {triggering ? 'Triggering...' : 'Start Execution'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
}
