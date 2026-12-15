import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Alert, CircularProgress, Button } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAuditEvents } from '../api/audit';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { useAppStore } from '../hooks/useAppStore';

export function AuditLogsPage() {
  const { namespaceId } = useAppStore();
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['audit-logs', namespaceId, page],
    queryFn: () => fetchAuditEvents(page, 100),
    enabled: !!namespaceId,
  });

  const content = data?.items || [];

  if (!namespaceId) {
    return <Alert severity="warning">No namespace selected.</Alert>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 2 }}>
          <ShieldAlert size={28} />
          System Audit Logs
        </Typography>
        <Button startIcon={<RefreshCw size={16} />} variant="outlined" onClick={() => refetch()}>
          Refresh
        </Button>
      </Box>

      {isError && (
        <Alert severity="error" sx={{ mb: 3 }}>Failed to load audit logs.</Alert>
      )}

      <Card className="glass-panel" sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Timestamp</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Resource</TableCell>
                <TableCell>Details</TableCell>
                <TableCell>Outcome</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4 }}><CircularProgress size={24} /></TableCell>
                </TableRow>
              )}
              {!isLoading && content.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No system audit records found.
                  </TableCell>
                </TableRow>
              )}
              {content.map((audit: any) => (
                <TableRow key={audit.id} hover>
                  <TableCell sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                    {new Date(audit.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{audit.actorSubject}</TableCell>
                  <TableCell>{audit.action}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{audit.entityType}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {audit.details}
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={audit.outcome} 
                      size="small" 
                      color={audit.outcome === 'SUCCESS' ? 'success' : 'error'}
                      variant="outlined" 
                      sx={{ fontWeight: 600, fontSize: '0.7rem', height: 20 }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}
