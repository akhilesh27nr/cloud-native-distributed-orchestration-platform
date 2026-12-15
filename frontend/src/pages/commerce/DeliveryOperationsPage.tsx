import React, { useState, useEffect } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress, Select, MenuItem, FormControl, InputLabel, Pagination } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAllDeliveries } from '../../api/commerce';
import { Truck, RefreshCw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { Link, useNavigate } from 'react-router-dom';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function DeliveryOperationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { lastEvent } = useGlobalEventsContext();
  
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(0);
  const size = 20;

  // Real-Time SSE Updates (188)
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.eventType.startsWith('DELIVERY_')) {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    }
  }, [lastEvent, queryClient]);

  // Main list query (182, 189)
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['deliveries', 'list', statusFilter, page, size],
    queryFn: () => {
      const filters: any = { page, size };
      if (statusFilter) filters.status = statusFilter;
      return fetchAllDeliveries(filters);
    },
  });

  // KPI Queries (181) - Authoritative metrics fetched individually
  const { data: totalData } = useQuery({ queryKey: ['deliveries', 'total'], queryFn: () => fetchAllDeliveries({ size: 1 }) });
  const { data: awaitingData } = useQuery({ queryKey: ['deliveries', 'AWAITING_DISPATCH'], queryFn: () => fetchAllDeliveries({ status: 'AWAITING_DISPATCH', size: 1 }) });
  const { data: transitData } = useQuery({ queryKey: ['deliveries', 'IN_TRANSIT'], queryFn: () => fetchAllDeliveries({ status: 'IN_TRANSIT', size: 1 }) });
  const { data: deliveredData } = useQuery({ queryKey: ['deliveries', 'DELIVERED'], queryFn: () => fetchAllDeliveries({ status: 'DELIVERED', size: 1 }) });

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1600, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Truck size={28} color="var(--accent-primary)" />
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Delivery Operations</Typography>
          </Box>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Monitor and manage outbound logistics and courier status.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => { queryClient.invalidateQueries({ queryKey: ['deliveries'] }); }}>
          Refresh Data
        </Button>
      </Box>

      {/* Analytics Summary (181) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Deliveries</Typography>
          <Typography variant="h4">{totalData?.totalItems ?? '-'}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Awaiting Dispatch</Typography>
          <Typography variant="h4" color="warning.main">
            {awaitingData?.totalItems ?? '-'}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">In Transit</Typography>
          <Typography variant="h4" color="primary.main">
            {transitData?.totalItems ?? '-'}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Delivered</Typography>
          <Typography variant="h4" color="success.main">
            {deliveredData?.totalItems ?? '-'}
          </Typography>
        </Card>
      </Box>

      {/* Filters (189) */}
      <Card className="glass-panel" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Status Filter</InputLabel>
            <Select
              value={statusFilter}
              label="Status Filter"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0); // Reset page on filter change
              }}
            >
              <MenuItem value=""><em>All Statuses</em></MenuItem>
              <MenuItem value="AWAITING_DISPATCH">Awaiting Dispatch</MenuItem>
              <MenuItem value="DISPATCHED">Dispatched</MenuItem>
              <MenuItem value="IN_TRANSIT">In Transit</MenuItem>
              <MenuItem value="OUT_FOR_DELIVERY">Out For Delivery</MenuItem>
              <MenuItem value="DELIVERED">Delivered</MenuItem>
              <MenuItem value="FAILED_ATTEMPT">Failed Attempt</MenuItem>
              <MenuItem value="RETURNED">Returned</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            Note: Search by tracking ID/order ID is unsupported by the current backend API.
          </Typography>
        </Box>
      </Card>

      <Card className="glass-panel" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {isLoading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading deliveries. {error?.message}</Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <TableContainer sx={{ flexGrow: 1 }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                    <TableCell>Tracking ID</TableCell>
                    <TableCell>Order ID</TableCell>
                    <TableCell>Package ID</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>Dispatched At</TableCell>
                    <TableCell>Delivered At</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data?.items?.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No deliveries found.</TableCell></TableRow>
                  )}
                  {data?.items?.map((delivery: any) => (
                    <TableRow key={delivery.trackingId} hover>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600 }}>
                        <Link to={`/commerce/deliveries/${delivery.trackingId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>
                          {delivery.trackingId}
                        </Link>
                      </TableCell>
                      {/* Explicit Order/Package Relationships (183) */}
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {delivery.orderId ? (
                          <Link to={`/commerce/orders/${delivery.orderId}`} style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>
                            {delivery.orderId}
                          </Link>
                        ) : 'N/A'}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {delivery.packageId ? (
                          <Link to={`/commerce/packages/${delivery.packageId}`} style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>
                            {delivery.packageId}
                          </Link>
                        ) : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <StatusLight status={delivery.currentStatus === 'DELIVERED' ? 'green' : ['FAILED_ATTEMPT', 'RETURNED'].includes(delivery.currentStatus) ? 'red' : 'amber'} />
                          <Typography sx={{ fontSize: '0.85rem' }}>{delivery.currentStatus}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>
                        {delivery.currentLatitude ? `${delivery.currentLatitude}, ${delivery.currentLongitude}` : 'Unknown'}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>{delivery.dispatchedAt ? new Date(delivery.dispatchedAt).toLocaleString() : '-'}</TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>{delivery.deliveredAt ? new Date(delivery.deliveredAt).toLocaleString() : '-'}</TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => navigate(`/commerce/deliveries/${delivery.trackingId}`)}>
                          Track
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
