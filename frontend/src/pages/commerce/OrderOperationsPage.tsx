import React, { useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress, Drawer, IconButton, Tabs, Tab } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAllOrders, fetchOrderInvestigation, fetchOrderTimeline } from '../../api/commerce';
import { PackageSearch, X, FileText, Activity, AlertTriangle } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { formatCurrency } from '../../utils/formatters';

function OrderDetailsDrawer({ orderId, onClose }: { orderId: string, onClose: () => void }) {
  const [tab, setTab] = useState(0);

  const { data: order, isLoading: orderLoading } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrderInvestigation(orderId),
    enabled: !!orderId
  });

  const { data: timeline, isLoading: timelineLoading } = useQuery({
    queryKey: ['order-timeline', orderId],
    queryFn: () => fetchOrderTimeline(orderId),
    enabled: !!orderId
  });

  if (orderLoading) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;

  return (
    <Drawer anchor="right" open={!!orderId} onClose={onClose} sx={{ '& .MuiDrawer-paper': { width: 600, bgcolor: 'var(--bg-secondary)', borderLeft: '1px solid var(--border-subtle)', color: 'white' } }}>
      <Box sx={{ p: 3, borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <PackageSearch size={24} color="var(--accent-primary)" />
          <Typography variant="h5" sx={{ fontWeight: 600 }}>Order Details</Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'text.secondary' }}><X size={20} /></IconButton>
      </Box>

      <Box sx={{ p: 3 }}>
        <Card className="glass-panel" sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Overview</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box><Typography color="text.secondary">Order ID</Typography><span style={{ fontFamily: 'monospace' }}>{order?.orderId}</span></Box>
            <Box><Typography color="text.secondary">Customer ID</Typography><span style={{ fontFamily: 'monospace' }}>{order?.customerId || '-'}</span></Box>
            <Box><Typography color="text.secondary">Total Amount</Typography>{formatCurrency(order?.totalAmount * 100, order?.currency || 'INR')}</Box>
            <Box><Typography color="text.secondary">Workflow ID</Typography><span style={{ fontFamily: 'monospace' }}>{order?.workflowExecutionId || '-'}</span></Box>
            <Box><Typography color="text.secondary">Order Status</Typography><Chip label={order?.orderStatus} size="small" color={order?.orderStatus === 'FAILED' ? 'error' : 'primary'} /></Box>
            <Box><Typography color="text.secondary">Workflow Status</Typography><Chip label={order?.workflowStatus || 'N/A'} size="small" variant="outlined" /></Box>
          </Box>
        </Card>

        <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2, borderBottom: '1px solid var(--border-subtle)' }} textColor="inherit" indicatorColor="primary">
          <Tab label="Lifecycle Timeline" icon={<Activity size={16} />} iconPosition="start" />
          <Tab label="Items" icon={<FileText size={16} />} iconPosition="start" />
        </Tabs>

        {tab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {timelineLoading && <CircularProgress size={24} />}
            {timeline?.timeline?.length === 0 && <Typography color="text.secondary">No timeline events.</Typography>}
            {timeline?.timeline?.map((evt: any, i: number) => (
              <Box key={evt.id || i} sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1, borderLeft: '2px solid var(--accent-primary)', mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{evt.stage}</Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{new Date(evt.at).toLocaleString()}</Typography>
                </Box>
                {evt.previousStage && <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Transitioned from {evt.previousStage}</Typography>}
                {evt.source && <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Source: {evt.source}</Typography>}
                {evt.reason && <Typography sx={{ fontSize: '0.75rem', color: 'error.main' }}>Reason: {evt.reason}</Typography>}
              </Box>
            ))}
          </Box>
        )}

        {tab === 1 && (
          <Box>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Product Name</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {order?.items?.map((item: any) => (
                  <TableRow key={item.productId}>
                    <TableCell>{item.productName}</TableCell>
                    <TableCell align="right">{item.quantity}</TableCell>
                    <TableCell align="right">{formatCurrency(item.lineTotal * 100, order.currency || 'INR')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>
    </Drawer>
  );
}

export function OrderOperationsPage() {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['active-orders'],
    queryFn: () => fetchAllOrders(),
    refetchInterval: 15000,
  });

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <PackageSearch size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Order Lifecycle Command Center</Typography>
        </Box>
        <Button variant="outlined" onClick={() => refetch()}>Refresh</Button>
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
                  <TableCell>Order ID</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Workflow</TableCell>
                  <TableCell>Items</TableCell>
                  <TableCell>Value</TableCell>
                  <TableCell>Created At</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items?.length === 0 && (
                  <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No orders found.</TableCell></TableRow>
                )}
                {data?.items?.map((order: any) => (
                  <TableRow key={order.orderId} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{order.orderId}</TableCell>
                    <TableCell>{order.customerId || 'Guest'}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <StatusLight status={['COMPLETED', 'DELIVERED'].includes(order.orderStatus) ? 'green' : order.orderStatus === 'FAILED' ? 'red' : 'amber'} />
                        <Typography sx={{ fontSize: '0.85rem' }}>{order.orderStatus}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={order.workflowStatus || 'PENDING'} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>{order.itemCount}</TableCell>
                    <TableCell>{formatCurrency(order.totalAmount * 100, order.currency || 'INR')}</TableCell>
                    <TableCell>{new Date(order.createdAt).toLocaleString()}</TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="contained" onClick={() => setSelectedOrderId(order.orderId)}>Investigate</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {selectedOrderId && (
        <OrderDetailsDrawer 
          orderId={selectedOrderId} 
          onClose={() => setSelectedOrderId(null)} 
        />
      )}
    </Box>
  );
}
