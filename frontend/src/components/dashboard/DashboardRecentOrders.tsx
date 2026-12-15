import React, { useState, useEffect } from 'react';
import { Box, Typography, Chip, TextField, MenuItem, Select, FormControl, InputLabel, Tooltip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { ShoppingBag, Search, Filter } from 'lucide-react';
import { useAllOrders } from '../../api/hooks/useCommerce';
import { useNavigate } from 'react-router-dom';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { useQueryClient } from '@tanstack/react-query';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { StatusLight, type StatusColor } from '../ui/StatusLight';

export function DashboardRecentOrders() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { recentEvents } = useGlobalEventsContext();

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [customerIdFilter, setCustomerIdFilter] = useState<string>('');

  const { data: ordersData, isLoading, isError, error } = useAllOrders({
    page,
    size,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    customerId: customerIdFilter || undefined
  });

  // Listen for real-time order updates to invalidate the query
  useEffect(() => {
    if (recentEvents.length > 0) {
      const latestEvent = recentEvents[0] as any;
      if (latestEvent.businessReferenceType === 'ORDER' || latestEvent.orderId) {
        queryClient.invalidateQueries({ queryKey: ['all-orders'] });
      }
    }
  }, [recentEvents, queryClient]);

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSize(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getOrderStatusColor = (status: string): any => {
    switch (status) {
      case 'ORDER_CREATED': return 'info';
      case 'PROCESSING': return 'warning';
      case 'DELIVERED': return 'success';
      case 'FAILED': return 'error';
      case 'CANCELLED': return 'error';
      default: return 'default';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  return (
    <DashboardSection
      title="Recent Orders"
      icon={<ShoppingBag size={20} />}
      isLoading={isLoading}
      isError={isError}
      error={error}
      isEmpty={!ordersData?.items?.length}
    >
      <Box sx={{ display: 'flex', gap: 2, p: 2, borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Filter size={16} />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>Filters</Typography>
        </Box>
        
        <FormControl size="small" variant="outlined" sx={{ minWidth: 150 }}>
          <InputLabel shrink>Status</InputLabel>
          <Select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
            label="Status"
            displayEmpty
          >
            <MenuItem value="ALL">All Statuses</MenuItem>
            <MenuItem value="ORDER_CREATED">Created</MenuItem>
            <MenuItem value="PROCESSING">Processing</MenuItem>
            <MenuItem value="DELIVERED">Delivered</MenuItem>
            <MenuItem value="FAILED">Failed</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </Select>
        </FormControl>

        <TextField
          size="small"
          label="Customer ID"
          variant="outlined"
          value={customerIdFilter}
          onChange={(e) => { setCustomerIdFilter(e.target.value); setPage(0); }}
          placeholder="Exact Match Only"
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ minWidth: 200 }}
        />

        <Tooltip title="The backend API does not support global text search or search by Order ID natively.">
          <TextField
            size="small"
            label="Search Orders"
            variant="outlined"
            placeholder="Unsupported"
            disabled
            slotProps={{
              inputLabel: { shrink: true },
              input: {
                endAdornment: <Search size={16} color="var(--text-disabled)" />
              }
            }}
            sx={{ minWidth: 200 }}
          />
        </Tooltip>
      </Box>

      <TableContainer>
        <Table size="small" sx={{ minWidth: 800 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'background.default' }}>
              <TableCell>Order ID</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Workflow</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell align="right">Items</TableCell>
              <TableCell align="right">Created</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ordersData?.items?.map((order: any) => (
              <TableRow 
                key={order.orderId}
                hover
                onClick={() => navigate(`/commerce/orders/${order.orderId}`)}
                sx={{ cursor: 'pointer', '&:last-child td, &:last-child th': { border: 0 } }}
              >
                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{order.orderId.substring(0, 18)}...</TableCell>
                <TableCell>
                  {order.customerPhone ? (
                    <Typography variant="body2">{order.customerPhone}</Typography>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{order.customerId?.substring(0, 8)}...</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip 
                    label={order.orderStatus} 
                    size="small" 
                    color={getOrderStatusColor(order.orderStatus)} 
                    sx={{ height: 20, fontSize: '0.7rem' }}
                  />
                </TableCell>
                <TableCell>
                  {order.workflowStatus ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <StatusLight status={order.workflowStatus === 'SUCCEEDED' ? 'success' : (order.workflowStatus === 'FAILED' ? 'error' : 'active')} />
                      <Typography variant="caption">{order.workflowStatus}</Typography>
                    </Box>
                  ) : (
                    <Typography variant="caption" color="text.disabled">N/A</Typography>
                  )}
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 500 }}>
                  {formatCurrency(order.totalAmount)}
                </TableCell>
                <TableCell align="right">
                  {order.itemCount}
                </TableCell>
                <TableCell align="right">
                  <Typography variant="caption" color="text.secondary">
                    {safeFormatDistanceToNow(order.createdAt, '-')}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      
      {ordersData && (
        <TablePagination
          component="div"
          count={ordersData.totalItems}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={size}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={[5, 10, 20]}
        />
      )}
    </DashboardSection>
  );
}
