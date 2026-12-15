import React, { useState, useEffect } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button, CircularProgress, Select, MenuItem, FormControl, InputLabel, Pagination, Alert } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAllDeliveries } from '../../api/commerce';
import { Send, RefreshCw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { Link, useNavigate } from 'react-router-dom';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function DispatchOperationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { recentEvents } = useGlobalEventsContext();
  const lastEvent = recentEvents[0];
  
  const [statusFilter, setStatusFilter] = useState<string>('AWAITING_DISPATCH');
  const [page, setPage] = useState<number>(0);
  const size = 20;

  // Real-Time SSE Updates (198)
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.eventType.startsWith('DELIVERY_') || lastEvent.eventType.startsWith('SHIPMENT_')) {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    }
  }, [lastEvent, queryClient]);

  // Main list query (192, 199)
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['deliveries', 'dispatch-list', statusFilter, page, size],
    queryFn: () => {
      const filters: any = { page, size };
      if (statusFilter) filters.status = statusFilter;
      return fetchAllDeliveries(filters);
    },
  });

  // KPI Queries (191) - Authoritative metrics
  const { data: awaitingData } = useQuery({ queryKey: ['deliveries', 'AWAITING_DISPATCH'], queryFn: () => fetchAllDeliveries({ status: 'AWAITING_DISPATCH', size: 1 }) });
  const { data: dispatchedData } = useQuery({ queryKey: ['deliveries', 'DISPATCHED'], queryFn: () => fetchAllDeliveries({ status: 'DISPATCHED', size: 1 }) });

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1600, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Send size={28} color="var(--accent-primary)" />
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Dispatch Operations</Typography>
          </Box>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Manage pending dispatches and handover packages to logistics.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => { queryClient.invalidateQueries({ queryKey: ['deliveries'] }); }}>
          Refresh Data
        </Button>
      </Box>

      {/* Analytics Summary (191) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Pending Dispatches (Awaiting)</Typography>
          <Typography variant="h4" color="warning.main">
            {awaitingData?.totalItems ?? '-'}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Dispatched (Handed Over)</Typography>
          <Typography variant="h4" color="primary.main">
            {dispatchedData?.totalItems ?? '-'}
          </Typography>
        </Card>
      </Box>

      {/* Explicit warning about missing features (191, 192) */}
      <Alert severity="info" sx={{ bgcolor: 'rgba(2, 136, 209, 0.1)', border: '1px solid rgba(2, 136, 209, 0.3)' }}>
        <Typography variant="body2">
          <strong>Backend Limitation Notice:</strong> The backend API does not currently expose a dedicated dispatch queue, priority metric, or standalone dispatch ID. The data below reflects the deliveries table. Queue positions, priority routing, and assignment pipelines are unsupported.
        </Typography>
      </Alert>

      {/* Filters (199) */}
      <Card className="glass-panel" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Status Filter</InputLabel>
            <Select
              value={statusFilter}
              label="Status Filter"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
            >
              <MenuItem value=""><em>All Deliveries</em></MenuItem>
              <MenuItem value="AWAITING_DISPATCH">Awaiting Dispatch</MenuItem>
              <MenuItem value="DISPATCHED">Dispatched</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Card>

      <Card className="glass-panel" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {isLoading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading dispatch queue. {error?.message}</Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <TableContainer sx={{ flexGrow: 1 }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                    <TableCell>Tracking / Delivery ID</TableCell>
                    <TableCell>Order ID</TableCell>
                    <TableCell>Package ID</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Driver Assignment</TableCell>
                    <TableCell>Vehicle</TableCell>
                    <TableCell>Created At</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data?.items?.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No pending dispatches found.</TableCell></TableRow>
                  )}
                  {data?.items?.map((item: any) => (
                    <TableRow key={item.trackingId} hover>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600 }}>
                        <Link to={`/commerce/dispatch/${item.trackingId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>
                          {item.trackingId}
                        </Link>
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {item.orderId ? <Link to={`/commerce/orders/${item.orderId}`} style={{ color: 'var(--text-secondary)' }}>{item.orderId}</Link> : 'N/A'}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {item.packageId ? <Link to={`/commerce/packages/${item.packageId}`} style={{ color: 'var(--text-secondary)' }}>{item.packageId}</Link> : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <StatusLight status={item.currentStatus === 'AWAITING_DISPATCH' ? 'amber' : 'green'} />
                          <Typography sx={{ fontSize: '0.85rem' }}>{item.currentStatus}</Typography>
                        </Box>
                      </TableCell>
                      {/* 193: No assignment support */}
                      <TableCell sx={{ color: 'text.disabled', fontSize: '0.85rem', fontStyle: 'italic' }}>Unsupported</TableCell>
                      {/* 195: No vehicle support */}
                      <TableCell sx={{ color: 'text.disabled', fontSize: '0.85rem', fontStyle: 'italic' }}>Unsupported</TableCell>
                      
                      <TableCell sx={{ fontSize: '0.85rem' }}>
                        {item.createdAt || item.dispatchedAt ? new Date(item.createdAt || item.dispatchedAt).toLocaleString() : '-'}
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => navigate(`/commerce/dispatch/${item.trackingId}`)}>
                          Review & Dispatch
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            
            {data?.totalPages > 1 && (
              <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', borderTop: '1px solid var(--border-subtle)' }}>
                <Pagination 
                  count={data.totalPages} 
                  page={page + 1} 
                  onChange={(_, newPage) => setPage(newPage - 1)} 
                  color="primary" 
                />
              </Box>
            )}
          </Box>
        )}
      </Card>
    </Box>
  );
}
