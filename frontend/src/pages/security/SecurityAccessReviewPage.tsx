import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Grid,
  Divider,
  CircularProgress,
  Chip,
  Alert,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from '@mui/material';
import { Search, ShieldAlert } from 'lucide-react';
import { fetchAuditEvents, type AuditEvent } from '../../api/audit';
import { useAppStore } from '../../hooks/useAppStore';

interface SecurityEvent {
  eventId: string;
  eventType: string;
  actor: string;
  action: string;
  outcome: string;
  timestamp: string;
  ipAddress: string;
  tenantId: string;
  namespaceId: string;
  correlationId: string;
}

export const SecurityAccessReviewPage: React.FC = () => {
  const { tenantId, namespaceId } = useAppStore();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [events, setEvents] = useState<SecurityEvent[]>([]);

  const mapAuditToSecurityEvent = (evt: AuditEvent): SecurityEvent => ({
    eventId: evt.id,
    eventType: `${evt.entityType || 'SYSTEM'}_${evt.action || 'EVENT'}`,
    actor: evt.actorSubject || 'system',
    action: `${evt.action}${evt.entityType ? ` (${evt.entityType}${evt.entityId ? `:${evt.entityId.slice(0, 8)}` : ''})` : ''}`,
    outcome: evt.outcome || 'UNKNOWN',
    timestamp: evt.createdAt,
    ipAddress: evt.ipAddress || '—',
    tenantId: evt.tenantId || tenantId || 'default',
    namespaceId: evt.namespaceId || namespaceId || 'default',
    correlationId: evt.correlationId || '—',
  });

  const handleSearch = async (searchTerm = query) => {
    setLoading(true);
    setError('');

    try {
      const trimmed = searchTerm.trim().toLowerCase();
      const res = await fetchAuditEvents(0, 100);
      const mapped = (res.items || []).map(mapAuditToSecurityEvent);
      const filtered = trimmed
        ? mapped.filter((item) =>
            [item.actor, item.action, item.ipAddress, item.correlationId, item.eventType, item.outcome]
              .filter(Boolean)
              .some((field) => field.toLowerCase().includes(trimmed))
          )
        : mapped;

      setEvents(filtered);
      if (filtered.length === 0) {
        setError('No real audit events match the search criteria.');
      }
    } catch (e: any) {
      setEvents([]);
      setError(e.response?.data?.message || e.response?.data?.error || 'Failed to retrieve audit events from control plane.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSearch('');
  }, [tenantId, namespaceId]);

  return (
    <Box sx={{ maxWidth: 1200, margin: '0 auto', p: 3 }}>
      <Typography variant="h4" sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
        <ShieldAlert color="#f44336" size={32} />
        Security Event Correlation
      </Typography>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Investigate security incidents by searching User, Action, Outcome, IP Address, or Correlation ID.
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 10 }}>
            <TextField
              fullWidth
              variant="outlined"
              label="Actor / Action / IP / Correlation ID"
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
              onClick={() => handleSearch()}
              disabled={loading}
              color="primary"
            >
              <Search style={{ marginRight: 8 }} size={20} /> Analyze
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {error && <Alert severity="info" sx={{ mb: 4 }}>{error}</Alert>}

      {loading && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress /></Box>}

      {!loading && events.length > 0 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Correlated Audit Event Chain ({events.length})</Typography>
          <Divider sx={{ mb: 2 }} />
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Timestamp</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Event</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Outcome</TableCell>
                <TableCell>IP Address</TableCell>
                <TableCell>Correlation ID</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {events.map((evt) => (
                <TableRow key={evt.eventId} sx={{ bgcolor: evt.outcome === 'UNAUTHORIZED' || evt.outcome === 'FAILURE' ? 'rgba(244,67,54,0.08)' : 'inherit' }}>
                  <TableCell>{evt.timestamp ? new Date(evt.timestamp).toLocaleString() : '—'}</TableCell>
                  <TableCell>{evt.actor}</TableCell>
                  <TableCell><Chip label={evt.eventType} size="small" variant="outlined" /></TableCell>
                  <TableCell><strong>{evt.action}</strong></TableCell>
                  <TableCell>
                    <Chip
                      label={evt.outcome}
                      size="small"
                      color={evt.outcome === 'SUCCESS' ? 'success' : evt.outcome === 'UNAUTHORIZED' ? 'error' : 'warning'}
                    />
                  </TableCell>
                  <TableCell>{evt.ipAddress}</TableCell>
                  <TableCell>{evt.correlationId}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
};
