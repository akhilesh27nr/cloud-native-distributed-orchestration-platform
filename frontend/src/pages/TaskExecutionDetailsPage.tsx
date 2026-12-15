import { useRef, useEffect, useState } from 'react';
import { Box, Typography, Card, Grid, Chip, Alert, CircularProgress, Button, Divider, Link } from '@mui/material';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getTaskExecution, getTaskLogs } from '../api/tasks';
import { useGlobalEvents } from '../hooks/useGlobalEvents';
import { ArrowLeft, Terminal, Server, RotateCcw, Play, XCircle, SkipForward } from 'lucide-react';
import { useCancelTask, useRetryTask, useReplayTask, useSkipTask } from '../api/hooks/useTasks';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ResourceActionBar } from '../components/ui/ResourceActionBar';
import { RequireRole } from '../components/auth/RequireRole';

export function TaskExecutionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const logsEndRef = useRef<HTMLDivElement>(null);
  
  useGlobalEvents(); // This will trigger invalidations on event updates

  const { data: execution, isLoading: execLoading, isError: execError } = useQuery({
    queryKey: ['task', id],
    queryFn: () => getTaskExecution(id!),
    enabled: !!id,
  });

  const [confirmAction, setConfirmAction] = useState<'CANCEL' | 'RETRY' | 'SKIP' | null>(null);

  const cancelMutation = useCancelTask();
  const retryMutation = useRetryTask();
  const replayMutation = useReplayTask();
  const skipMutation = useSkipTask();

  const handleConfirmAction = () => {
    if (!id) return;
    if (confirmAction === 'CANCEL') cancelMutation.mutate(id, { onSettled: () => setConfirmAction(null) });
    if (confirmAction === 'RETRY') retryMutation.mutate(id, { onSettled: () => setConfirmAction(null) });
    if (confirmAction === 'SKIP') skipMutation.mutate(id, { onSettled: () => setConfirmAction(null) });
  };
  const handleReplay = () => {
    replayMutation.mutate(id!, {
      onSuccess: (newExec: any) => navigate(`/task-executions/${newExec.executionId}`)
    });
  };

  const { data: logs, isLoading: logsLoading } = useQuery({
    queryKey: ['task-logs', id],
    queryFn: () => getTaskLogs(id!),
    enabled: !!id,
    refetchInterval: () => {
      // Stop polling if status is terminal
      const status = execution?.status;
      if (status === 'SUCCEEDED' || status === 'FAILED' || status === 'LOST') return false;
      return 3000;
    },
  });

  useEffect(() => {
    // Auto scroll logs
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  if (execLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>;

  if (execError || !execution) {
    return <Alert severity="error" sx={{ m: 3 }}>Failed to load task execution {id}.</Alert>;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED': return 'error';
      case 'RUNNING': return 'primary';
      case 'QUEUED': return 'warning';
      default: return 'default';
    }
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 2 }}>
        <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/task-executions')} color="inherit">
          Back
        </Button>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Task Execution</Typography>
      </Box>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card className="glass-panel" sx={{ p: 3, height: '100%' }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Execution ID</Typography>
            <Typography variant="body1" sx={{ fontFamily: 'monospace', mb: 2 }}>{execution.id}</Typography>
            
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Status</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Chip 
                label={execution.status} 
                size="small" 
                color={getStatusColor(execution.status) as any}
                sx={{ fontWeight: 600 }}
              />
              <ResourceActionBar>
                <RequireRole roles={['ADMIN', 'OPERATOR']}>
                  {(execution.status === 'CREATED' || execution.status === 'QUEUED' || execution.status === 'DISPATCHED' || execution.status === 'CLAIMED' || execution.status === 'RUNNING') && (
                    <Button size="small" variant="outlined" color="error" startIcon={<XCircle size={14} />} onClick={() => setConfirmAction('CANCEL')} disabled={cancelMutation.isPending}>
                      Cancel
                    </Button>
                  )}
                  {(execution.status === 'FAILED' || execution.status === 'TIMED_OUT' || execution.status === 'LOST') && (
                    <>
                      <Button size="small" variant="outlined" color="warning" startIcon={<RotateCcw size={14} />} onClick={() => setConfirmAction('RETRY')} disabled={retryMutation.isPending}>
                        Retry
                      </Button>
                      <Button size="small" variant="outlined" color="success" startIcon={<SkipForward size={14} />} onClick={() => setConfirmAction('SKIP')} disabled={skipMutation.isPending}>
                        Skip
                      </Button>
                    </>
                  )}
                  <Button size="small" variant="outlined" color="primary" startIcon={<Play size={14} />} onClick={handleReplay} disabled={replayMutation.isPending}>
                    Replay
                  </Button>
                </RequireRole>
              </ResourceActionBar>
            </Box>
            
            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Started At</Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>{execution.startedAt ? new Date(execution.startedAt).toLocaleString() : 'Pending'}</Typography>
            
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Completed At</Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>{execution.completedAt ? new Date(execution.completedAt).toLocaleString() : '-'}</Typography>

            {execution.workerId && (
              <>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>Assigned Worker</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Server size={16} />
                  <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{execution.workerId}</Typography>
                </Box>
              </>
            )}

            <Box sx={{ mt: 2 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="text.secondary">Failure Type</Typography>
                  <Typography variant="body1">{execution.failureType || '-'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="text.secondary">Retry Count</Typography>
                  <Typography variant="body1">{execution.retryCount || 0}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="text.secondary">Exit Code</Typography>
                  <Typography variant="body1">{execution.exitCode !== undefined && execution.exitCode !== null ? execution.exitCode : '-'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="text.secondary">Business Reference</Typography>
                  <Typography variant="body1">
                    {execution.businessReference ? (
                      <Chip label={execution.businessReference} size="small" color="primary" variant="outlined" />
                    ) : '-'}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          </Card>
        </Grid>
        
        <Grid size={{ xs: 12, md: 7 }}>
          <Card className="glass-panel" sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Terminal size={20} />
              <Typography variant="h6">Live Logs</Typography>
            </Box>
            
            <Box sx={{ 
              flexGrow: 1, 
              bgcolor: '#0d1117', // GitHub dark terminal background
              color: '#c9d1d9',
              p: 2, 
              borderRadius: 1, 
              overflowY: 'auto',
              fontFamily: '"Fira Code", "Courier New", Courier, monospace',
              fontSize: '0.8rem',
              minHeight: 300,
              maxHeight: 500,
              boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
            }}>
              {logsLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress size={24} /></Box>
              ) : (!logs || logs.length === 0) ? (
                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>No logs available for this execution.</Typography>
              ) : (
                logs.map((log: any) => (
                  <Box key={log.id} sx={{ mb: 0.5, borderBottom: '1px solid rgba(255,255,255,0.05)', pb: 0.5 }}>
                    <Typography component="span" sx={{ color: 'text.secondary', mr: 2, fontSize: '0.75rem' }}>
                      {new Date(log.timestamp).toISOString()}
                    </Typography>
                    <Typography component="span" sx={{ 
                      color: log.logLevel === 'ERROR' ? '#ff7b72' : log.logLevel === 'WARN' ? '#d2a8ff' : '#79c0ff',
                      mr: 2,
                      fontWeight: 600,
                      fontSize: '0.75rem'
                    }}>
                      [{log.logLevel}]
                    </Typography>
                    <Typography component="span" sx={{ wordBreak: 'break-all' }}>
                      {log.message}
                    </Typography>
                  </Box>
                ))
              )}
              <div ref={logsEndRef} />
            </Box>
          </Card>
        </Grid>
      </Grid>
      
      <ConfirmDialog
        open={confirmAction !== null}
        title={`${confirmAction === 'CANCEL' ? 'Cancel' : confirmAction === 'RETRY' ? 'Retry' : 'Skip'} Task Execution?`}
        content={`Are you sure you want to ${confirmAction?.toLowerCase()} this task execution? This action may be irreversible.`}
        confirmText={`Yes, ${confirmAction === 'CANCEL' ? 'Cancel' : confirmAction === 'RETRY' ? 'Retry' : 'Skip'}`}
        isProcessing={cancelMutation.isPending || retryMutation.isPending || skipMutation.isPending}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
        destructive={confirmAction === 'CANCEL'}
      />
    </Box>
  );
}
