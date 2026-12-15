import React, { useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress, Collapse, IconButton } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAllCarts } from '../../api/commerce';
import { ShoppingCart, ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { formatCurrency } from '../../utils/formatters';

export function CartOperationsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['active-carts'],
    queryFn: () => fetchAllCarts(),
    refetchInterval: 30000,
  });

  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <ShoppingCart size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Cart Intelligence</Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()}>Refresh</Button>
      </Box>

      {/* Analytics Summary */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Active Carts</Typography>
          <Typography variant="h4">{data?.totalItems || 0}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Value in Active Carts</Typography>
          <Typography variant="h4">{formatCurrency((data?.items || []).reduce((acc: any, c: any) => acc + (c.total || 0), 0) * 100, 'INR')}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">High Value Carts (&gt;$100)</Typography>
          <Typography variant="h4">{(data?.items || []).filter((c: any) => c.total > 100).length}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Idle Carts (&gt;10m)</Typography>
          <Typography variant="h4">{(data?.items || []).filter((c: any) => new Date().getTime() - new Date(c.updatedAt).getTime() > 600000).length}</Typography>
        </Card>
      </Box>

      <Card className="glass-panel" sx={{ flexGrow: 1 }}>
        {isLoading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error: {(error as any).message}</Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                  <TableCell width={50}></TableCell>
                  <TableCell>Cart ID / Session</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Items</TableCell>
                  <TableCell>Value</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last Updated</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items?.length === 0 && (
                  <TableRow><TableCell colSpan={7} align="center" sx={{ py: 3 }}>No active carts found.</TableCell></TableRow>
                )}
                {data?.items?.map((cart: any) => {
                  const isExpanded = !!expandedRows[cart.cartId];
                  const isIdle = new Date().getTime() - new Date(cart.updatedAt).getTime() > 600000;
                  
                  return (
                    <React.Fragment key={cart.cartId}>
                      <TableRow hover sx={{ '& > *': { borderBottom: 'unset' } }}>
                        <TableCell>
                          <IconButton size="small" onClick={() => toggleRow(cart.cartId)}>
                            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </IconButton>
                        </TableCell>
                        <TableCell>
                          <Typography sx={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.85rem' }}>{cart.cartId}</Typography>
                          <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', fontFamily: 'monospace' }}>{cart.sessionId}</Typography>
                        </TableCell>
                        <TableCell>{cart.displayName || cart.customerId || 'Guest'}</TableCell>
                        <TableCell>{cart.items?.length || 0} items</TableCell>
                        <TableCell>{formatCurrency(cart.total * 100, cart.currency || 'INR')}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <StatusLight status={isIdle ? 'amber' : 'green'} />
                            <Typography sx={{ fontSize: '0.85rem' }}>{isIdle ? 'IDLE' : cart.status}</Typography>
                          </Box>
                        </TableCell>
                        <TableCell>{new Date(cart.updatedAt).toLocaleTimeString()}</TableCell>
                      </TableRow>
                      
                      <TableRow>
                        <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={7}>
                          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                            <Box sx={{ margin: 1, p: 2, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}>
                              <Typography variant="subtitle2" gutterBottom>Cart Contents</Typography>
                              <Table size="small">
                                <TableHead>
                                  <TableRow>
                                    <TableCell>Product ID</TableCell>
                                    <TableCell>Product Name</TableCell>
                                    <TableCell align="right">Qty</TableCell>
                                    <TableCell align="right">Unit Price</TableCell>
                                    <TableCell align="right">Total</TableCell>
                                    <TableCell align="right">Added At</TableCell>
                                  </TableRow>
                                </TableHead>
                                <TableBody>
                                  {cart.items?.map((item: any) => (
                                    <TableRow key={item.productId}>
                                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{item.productId}</TableCell>
                                      <TableCell>{item.productName}</TableCell>
                                      <TableCell align="right">{item.quantity}</TableCell>
                                      <TableCell align="right">{formatCurrency(item.unitPrice * 100, cart.currency || 'INR')}</TableCell>
                                      <TableCell align="right">{formatCurrency(item.lineTotal * 100, cart.currency || 'INR')}</TableCell>
                                      <TableCell align="right" sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(item.addedAt).toLocaleTimeString()}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </Box>
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </Box>
  );
}
