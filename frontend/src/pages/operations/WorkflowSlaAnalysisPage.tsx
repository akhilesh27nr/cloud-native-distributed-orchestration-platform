import React from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Alert, CircularProgress, Chip, Button } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { useAppStore } from '../../hooks/useAppStore';
import { Activity, Clock, AlertTriangle, RefreshCw } from 'lucide-react';

export function WorkflowSlaAnalysisPage() {
  const { namespaceId } = useAppStore();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['sla-analytics', namespaceId],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/analytics/sla', {
        params: { namespaceId },
        signal,
      });
      return response.data;
    },
    enabled: !!namespaceId,
    refetchInterval: 30000,
  });

  if (!namespaceId) return <Alert severity="warning">No namespace selected.</Alert>;
  if (isLoading) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  if (isError) return <Alert severity="error">Failed to load SLA analytics: {(error as any)?.message}</Alert>;

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Activity size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Workflow SLA & Bottleneck Analysis</Typography>
        </Box>
        <Button startIcon={<RefreshCw size={16} />} variant="outlined" onClick={() => refetch()}>
          Refresh
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', borderColor: data?.totalViolations > 0 ? 'var(--status-red)' : undefined }}>
          <Typography variant="h3" sx={{ fontWeight: 700, color: data?.totalViolations > 0 ? 'var(--status-red)' : 'var(--status-green)' }}>{data?.totalViolations || 0}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Total Violations</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h3" sx={{ fontWeight: 700, color: 'var(--status-blue)' }}>{data?.p50 ? `${data.p50.toFixed(2)}s` : 'N/A'}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>P50 Workflow Duration (7d)</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h3" sx={{ fontWeight: 700, color: 'var(--status-amber)' }}>{data?.p90 ? `${data.p90.toFixed(2)}s` : 'N/A'}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>P90 Workflow Duration (7d)</Typography>
        </Card>
      </Box>

      <Typography variant="h6" sx={{ fontWeight: 600, mt: 2 }}>Slowest Task Definitions</Typography>
      <Card className="glass-panel" sx={{ overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Task Definition ID</TableCell>
                <TableCell align="right">Average Duration (7d)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.slowestNodes?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={2} align="center" sx={{ py: 4, color: 'text.secondary' }}>No tasks found in the last 7 days.</TableCell>
                </TableRow>
              )}
              {data?.slowestNodes?.map((node: any, idx: number) => (
                <TableRow key={idx} hover>
                  <TableCell sx={{ fontWeight: 600, fontFamily: 'monospace' }}>{node.task_definition_id}</TableCell>
                  <TableCell align="right">
                    <Chip 
                      icon={<Clock size={14} />} 
                      label={`${Number(node.avg_duration).toFixed(2)}s`} 
                      size="small" 
                      color="warning" 
                      variant="outlined" 
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Typography variant="h6" sx={{ fontWeight: 600, mt: 2 }}>Workflow SLA Violations</Typography>
      <Card className="glass-panel" sx={{ overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Workflow Execution ID</TableCell>
                <TableCell>Definition ID</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Duration</TableCell>
                <TableCell align="right">SLA Target</TableCell>
                <TableCell align="right">Excess</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.workflowViolations?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No workflow violations found.</TableCell>
                </TableRow>
              )}
              {data?.workflowViolations?.map((v: any, idx: number) => {
                const excess = v.duration - v.sla_seconds;
                return (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{v.id}</TableCell>
                    <TableCell>{v.workflow_definition_id}</TableCell>
                    <TableCell><Chip label={v.status} size="small" /></TableCell>
                    <TableCell align="right">{Number(v.duration).toFixed(1)}s</TableCell>
                    <TableCell align="right">{v.sla_seconds}s</TableCell>
                    <TableCell align="right" sx={{ color: 'var(--status-red)', fontWeight: 600 }}>
                      +{Number(excess).toFixed(1)}s
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      
      <Typography variant="h6" sx={{ fontWeight: 600, mt: 2 }}>Task SLA Violations</Typography>
      <Card className="glass-panel" sx={{ overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Task Execution ID</TableCell>
                <TableCell>Definition ID</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Duration</TableCell>
                <TableCell align="right">SLA Target</TableCell>
                <TableCell align="right">Excess</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.taskViolations?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No task violations found.</TableCell>
                </TableRow>
              )}
              {data?.taskViolations?.map((v: any, idx: number) => {
                const excess = v.duration - v.sla_seconds;
                return (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{v.id}</TableCell>
                    <TableCell>{v.task_definition_id}</TableCell>
                    <TableCell><Chip label={v.status} size="small" /></TableCell>
                    <TableCell align="right">{Number(v.duration).toFixed(1)}s</TableCell>
                    <TableCell align="right">{v.sla_seconds}s</TableCell>
                    <TableCell align="right" sx={{ color: 'var(--status-red)', fontWeight: 600 }}>
                      +{Number(excess).toFixed(1)}s
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

    </Box>
  );
}
