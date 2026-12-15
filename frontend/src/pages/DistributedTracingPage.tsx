import React, { useState } from 'react';
import { Box, Typography, TextField, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { getTraceDetails } from '../api/intelligence';
import type { TraceDetails } from '../api/intelligence';

const DistributedTracingPage: React.FC = () => {
  const [traceId, setTraceId] = useState('');
  const [trace, setTrace] = useState<TraceDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    if (!traceId) return;
    setLoading(true);
    setError('');
    try {
      const res = await getTraceDetails(traceId);
      setTrace(res.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch trace.');
      setTrace(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Distributed Tracing</Typography>
      
      <Box sx={{ display: 'flex', gap: 2, mb: 4, p: 2 }} component={Paper}>
        <TextField 
          label="Trace ID" 
          variant="outlined" 
          fullWidth 
          value={traceId} 
          onChange={(e) => setTraceId(e.target.value)} 
          onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
        />
        <Button variant="contained" onClick={handleSearch} disabled={loading || !traceId} startIcon={<SearchIcon />}>
          Search
        </Button>
      </Box>

      {error && <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>}

      {trace && (
        <Paper sx={{ p: 3 }}>
          <Box sx={{ mb: 3 }}>
            <Typography variant="h6">Trace Overview</Typography>
            <Typography variant="body2"><strong>Root Service:</strong> {trace.rootService}</Typography>
            <Typography variant="body2"><strong>Total Duration:</strong> {trace.totalDurationMs} ms</Typography>
            <Typography variant="body2"><strong>Spans:</strong> {trace.spans.length}</Typography>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Service</TableCell>
                  <TableCell>Operation</TableCell>
                  <TableCell>Duration (ms)</TableCell>
                  <TableCell>Start Time</TableCell>
                  <TableCell>Tags</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {trace.spans.map((span) => (
                  <TableRow key={span.spanId}>
                    <TableCell><Chip label={span.service} size="small" color="primary" variant="outlined" /></TableCell>
                    <TableCell>{span.operationName}</TableCell>
                    <TableCell>{span.durationMs}</TableCell>
                    <TableCell>{new Date(span.startTime).toLocaleString()}</TableCell>
                    <TableCell>
                      {Object.entries(span.tags).map(([k, v]) => (
                        <Chip key={k} label={`${k}=${v}`} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                      ))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
};

export default DistributedTracingPage;
