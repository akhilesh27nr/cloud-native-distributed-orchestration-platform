import React from 'react';
import { Card, Typography, Box, CircularProgress, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { ShoppingCart } from 'lucide-react';
import { useCustomerCart } from '../../api/hooks/useCommerce';

export function CustomerCartSummary({ sessionId }: { sessionId: string }) {
  const { data: cart, isLoading, isError, error } = useCustomerCart(sessionId);

  return (
    <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <ShoppingCart size={24} color="var(--accent-primary)" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Active Cart</Typography>
        </Box>
        {cart?.status && (
          <Chip label={cart.status} size="small" color="primary" />
        )}
      </Box>

      {isLoading ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <CircularProgress />
        </Box>
      ) : isError ? (
        <Box sx={{ flexGrow: 1, color: 'var(--status-red)', p: 2 }}>
          Cart summary unavailable. {error?.message}
        </Box>
      ) : !cart || !cart.cartId || cart.items?.length === 0 ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <Typography color="text.secondary">No active cart.</Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mb: 3, fontSize: '0.85rem' }}>
            <Box><Typography color="text.secondary">Cart ID</Typography><Typography sx={{ fontFamily: 'monospace' }}>{cart.cartId}</Typography></Box>
            <Box><Typography color="text.secondary">Total Items</Typography><Typography>{cart.items.length}</Typography></Box>
            <Box><Typography color="text.secondary">Cart Total</Typography><Typography>{(cart.total / 100).toFixed(2)} {cart.currency || 'INR'}</Typography></Box>
            <Box><Typography color="text.secondary">Last Updated</Typography><Typography>{new Date(cart.updatedAt).toLocaleString()}</Typography></Box>
          </Box>

          <Typography variant="subtitle2" sx={{ mb: 1, color: 'text.secondary' }}>Cart Items</Typography>
          <TableContainer sx={{ flexGrow: 1, maxHeight: 300 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                  <TableCell>Product</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Unit Price</TableCell>
                  <TableCell align="right">Line Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cart.items.map((item: any) => (
                  <TableRow key={item.cartItemId} hover>
                    <TableCell>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 500 }}>{item.productNameSnapshot || item.productId}</Typography>
                      <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>SKU: {item.sku}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.85rem' }}>{item.quantity}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.85rem' }}>{(item.unitPrice / 100).toFixed(2)}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.85rem', fontWeight: 600 }}>{(item.lineTotal / 100).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}
    </Card>
  );
}
