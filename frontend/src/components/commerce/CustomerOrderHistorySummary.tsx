import React from 'react';
import { Card, Typography, Box, CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button } from '@mui/material';
import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAllOrders } from '../../api/hooks/useCommerce';

export function CustomerOrderHistorySummary({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useAllOrders({ sessionId });

  return (
    <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <ShoppingBag size={24} color="var(--accent-primary)" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Recent Orders</Typography>
        </Box>
        {data?.totalItems !== undefined && (
          <Typography variant="body2" color="text.secondary">
            Total known: {data.totalItems}
          </Typography>
        )}
      </Box>

      {isLoading ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <CircularProgress />
        </Box>
      ) : isError ? (
        <Box sx={{ flexGrow: 1, color: 'var(--status-red)', p: 2 }}>
          Order history unavailable. {error?.message}
        </Box>
      ) : data?.items?.length === 0 ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <Typography color="text.secondary">No recent orders found for this session.</Typography>
        </Box>
      ) : (
        <TableContainer sx={{ flexGrow: 1 }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Order ID</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.items?.map((order: any) => (
                <TableRow key={order.orderId} hover>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{order.orderNumber || order.orderId}</TableCell>
                  <TableCell>{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>{(order.totalAmountMinorUnits / 100).toFixed(2)} {order.currency || 'INR'}</TableCell>
                  <TableCell>
                    <Chip label={order.orderStatus} size="small" />
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="outlined" onClick={() => navigate(`/commerce/orders/${order.orderId}`)}>View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Card>
  );
}
