import { apiClient } from '../../api/client';
import React, { useState } from 'react';
import { Box, Typography, Paper, TextField, Button, Grid, Divider, CircularProgress, Chip, Alert } from '@mui/material';
import { Search, Server, GitMerge, FileText, Database } from 'lucide-react';
import axios from 'axios';

interface TraceStep {
  service: string;
  operation: string;
  startTime: string;
  endTime: string;
  durationMs: number;
  status: string;
  error?: string;
  traceId: string;
  correlationId: string;
}

export const SystemTracePage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [traceSteps, setTraceSteps] = useState<TraceStep[]>([]);

  const handleSearch = async () => {
    if (!query) return;
    setLoading(true);
    setError('');
    setTraceSteps([]);

    try {
      // In a full implementation, we'd have a dedicated Trace API Gateway that aggregates
      // logs from ShopSphere (SQLite) + Control Plane (Postgres) + Worker (RabbitMQ).
      // Here we proxy through the frontend using a simulated aggregator.
      const res = await apiClient.get('/analytics/trace/${query}');
      setTraceSteps(res.data.steps || []);
    } catch (e: any) {
      setError(e.response?.data?.error || 'Trace not found or error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const renderIcon = (service: string) => {
    switch(service) {
      case 'Frontend': return <Search size={20} />;
      case 'ShopSphere API': return <Server size={20} />;
      case 'Control Plane': return <GitMerge size={20} />;
      case 'Worker Agent': return <FileText size={20} />;
      default: return <Database size={20} />;
    }
  };

  return (
    <Box sx={{ maxWidth: 1000, margin: '0 auto', p: 3 }}>
      <Typography variant="h4" sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Search color="#ff9800" size={32} />
        End-to-End Request Tracing
      </Typography>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Enter a Trace ID, Correlation ID, Order ID, or Workflow Execution ID to visualize the full request path.
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 10 }}>
            <TextField 
              fullWidth 
              variant="outlined" 
              label="Trace / Correlation / Entity ID" 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Grid>
          <Grid size={{ xs: 2 }}>
            <Button 
              fullWidth 
              variant="contained" 
              size="large" 
              sx={{ height: '100%' }}
              onClick={handleSearch}
              disabled={loading || !query}
            >
              Trace
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 4 }}>{error}</Alert>}
      
      {loading && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress /></Box>}

      {!loading && traceSteps.length > 0 && (
        <Paper sx={{ p: 0, overflow: 'hidden' }}>
          <Box sx={{ p: 3, bgcolor: '#f5f5f5', borderBottom: '1px solid #ddd' }}>
            <Typography variant="h6">Trace Waterfall</Typography>
            <Typography variant="body2" color="text.secondary">
              Correlation ID: {traceSteps[0]?.correlationId} | Trace ID: {traceSteps[0]?.traceId}
            </Typography>
          </Box>
          <Box sx={{ p: 0 }}>
            {traceSteps.map((step, idx) => (
              <Box key={idx} sx={{ p: 3, borderBottom: '1px solid #eee', display: 'flex', gap: 3, bgcolor: step.status === 'FAILED' ? '#fff4f4' : 'inherit' }}>
                <Box sx={{ pt: 1, color: 'text.secondary' }}>
                  {renderIcon(step.service)}
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                      {step.service} <span style={{ color: '#888', fontWeight: 'normal' }}>— {step.operation}</span>
                    </Typography>
                    <Chip 
                      label={step.status} 
                      color={step.status === 'SUCCEEDED' ? 'success' : step.status === 'FAILED' ? 'error' : 'warning'} 
                      size="small" 
                    />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {new Date(step.startTime).toISOString()} → {new Date(step.endTime).toISOString()} ({step.durationMs}ms)
                  </Typography>
                  {step.error && (
                    <Typography variant="body2" color="error.main" sx={{ mt: 1, bgcolor: '#ffebee', p: 1, borderRadius: 1 }}>
                      {step.error}
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        </Paper>
      )}
    </Box>
  );
};
