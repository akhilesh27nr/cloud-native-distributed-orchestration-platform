import React, { useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress, Drawer, IconButton, Tabs, Tab, Divider } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchActiveCustomers, fetchCustomerSession, fetchSessionActivity, fetchAllOrders, fetchCart } from '../../api/commerce';
import { Users, X, User, ShoppingBag, Activity, ShoppingCart, ArrowRight } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { useNavigate } from 'react-router-dom';

function CustomerDetailsDrawer({ sessionId, customerId, onClose }: { sessionId: string, customerId?: string, onClose: () => void }) {
  const [tab, setTab] = useState(0);
  const navigate = useNavigate();

  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => fetchCustomerSession(sessionId),
    enabled: !!sessionId
  });

  const { data: activity, isLoading: activityLoading } = useQuery({
    queryKey: ['session-activity', sessionId],
    queryFn: () => fetchSessionActivity(sessionId),
    enabled: !!sessionId
  });

  const { data: orders, isLoading: ordersLoading } = useQuery({
    queryKey: ['session-orders', sessionId],
    queryFn: () => fetchAllOrders({ sessionId }),
    enabled: !!sessionId
  });

  const { data: cart } = useQuery({
    queryKey: ['session-cart', sessionId],
    queryFn: () => fetchCart(sessionId),
    enabled: !!sessionId
  });

  if (sessionLoading) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;

  return (
    <Drawer anchor="right" open={!!sessionId} onClose={onClose} sx={{ '& .MuiDrawer-paper': { width: 700, bgcolor: 'var(--bg-secondary)', borderLeft: '1px solid var(--border-subtle)', color: 'white' } }}>
      <Box sx={{ p: 3, borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <User size={24} color="var(--accent-primary)" />
          <Typography variant="h5" sx={{ fontWeight: 600 }}>Customer 360 Operations</Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'text.secondary' }}><X size={20} /></IconButton>
      </Box>

      <Box sx={{ p: 3, overflowY: 'auto' }}>
        <Card className="glass-panel" sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Profile & Session</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box><Typography color="text.secondary">Name</Typography>{session?.displayName || 'Guest'}</Box>
            <Box><Typography color="text.secondary">Email</Typography>{session?.maskedEmail || '-'}</Box>
            <Box><Typography color="text.secondary">Account Type</Typography>{session?.accountType || 'GUEST'}</Box>
            <Box><Typography color="text.secondary">Session ID</Typography><span style={{ fontFamily: 'monospace' }}>{session?.sessionId}</span></Box>
            <Box><Typography color="text.secondary">Customer ID</Typography><span style={{ fontFamily: 'monospace' }}>{session?.customerId || '-'}</span></Box>
            <Box><Typography color="text.secondary">Status</Typography>
              <Chip label={session?.sessionStatus} size="small" color={session?.sessionStatus === 'ACTIVE' ? 'success' : 'default'} />
            </Box>
            <Box><Typography color="text.secondary">Device</Typography>{session?.deviceType} - {session?.browser}</Box>
            <Box><Typography color="text.secondary">Current Page</Typography>{session?.currentPage}</Box>
          </Box>
        </Card>

        <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2, borderBottom: '1px solid var(--border-subtle)' }} textColor="inherit" indicatorColor="primary">
          <Tab label="Activity Timeline" icon={<Activity size={16} />} iconPosition="start" />
          <Tab label="Orders & Intelligence" icon={<ShoppingBag size={16} />} iconPosition="start" />
          <Tab label="Cart & Checkout" icon={<ShoppingCart size={16} />} iconPosition="start" />
        </Tabs>

        {tab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {activityLoading && <CircularProgress size={24} />}
            {activity?.items?.length === 0 && <Typography color="text.secondary">No recent activity.</Typography>}
            {activity?.items?.map((act: any) => (
              <Box key={act.eventId} sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1, borderLeft: '2px solid var(--accent-primary)', mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{act.eventType}</Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{new Date(act.timestamp).toLocaleString()}</Typography>
                </Box>
                {act.payload && (
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    {act.payload}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        )}

        {tab === 1 && (
          <Box>
            {ordersLoading && <CircularProgress size={24} />}
            {orders?.items?.length === 0 && <Typography color="text.secondary">No orders found.</Typography>}
            {orders?.items?.map((order: any) => (
              <Card key={order.orderId} className="glass-panel" sx={{ p: 2, mb: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600, fontFamily: 'monospace', mb: 0.5 }}>{order.orderId}</Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(order.createdAt).toLocaleString()}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Chip label={order.orderStatus} size="small" />
                    <Button size="small" variant="contained" onClick={() => navigate(`/commerce/investigate?id=${order.orderId}`)}>Full 360 Trace</Button>
                  </Box>
                </Box>
                <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <span>Customer</span> <ArrowRight size={10} />
                  <span>Session</span> <ArrowRight size={10} />
                  <span>Order</span> <ArrowRight size={10} />
                  <span>Workflow</span> <ArrowRight size={10} />
                  <span>Package</span> <ArrowRight size={10} />
                  <span>Delivery</span>
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, fontSize: '0.8rem' }}>
                  <Box><Typography color="text.secondary">Total</Typography>${order.totalAmount?.toFixed(2) || '0.00'}</Box>
                  <Box><Typography color="text.secondary">Workflow</Typography>{order.workflowStatus || 'Unavailable'}</Box>
                  <Box><Typography color="text.secondary">Dispatch</Typography>{order.dispatchStatus || 'Unavailable'}</Box>
                </Box>
              </Card>
            ))}
          </Box>
        )}

        {tab === 2 && (
          <Box>
            {!cart ? (
               <Typography color="text.secondary">No active cart for this session.</Typography>
            ) : (
               <Card className="glass-panel" sx={{ p: 2, mb: 2 }}>
                 <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                   <Typography sx={{ fontWeight: 600 }}>Current Cart</Typography>
                   <Chip label={cart.status || 'ACTIVE'} size="small" />
                 </Box>
                 <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
                   <Box><Typography color="text.secondary">Cart ID</Typography><span style={{ fontFamily: 'monospace' }}>{cart.cartId || 'Unavailable'}</span></Box>
                   <Box><Typography color="text.secondary">Items</Typography>{cart.items?.length || 0}</Box>
                   <Box><Typography color="text.secondary">Subtotal</Typography>${cart.subtotal?.toFixed(2) || '0.00'}</Box>
                   <Box><Typography color="text.secondary">Last Updated</Typography>{cart.updatedAt ? new Date(cart.updatedAt).toLocaleString() : 'N/A'}</Box>
                 </Box>
               </Card>
            )}
          </Box>
        )}
      </Box>
    </Drawer>
  );
}

export function Customer360Page() {
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['active-customers'],
    queryFn: () => fetchActiveCustomers({ status: 'ACTIVE' }),
    refetchInterval: 30000,
  });

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Users size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Customer 360 Operations</Typography>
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
                  <TableCell>Customer / Email</TableCell>
                  <TableCell>Session ID</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last Activity</TableCell>
                  <TableCell>Current Page</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items?.length === 0 && (
                  <TableRow><TableCell colSpan={6} align="center" sx={{ py: 3 }}>No active customers.</TableCell></TableRow>
                )}
                {data?.items?.map((item: any) => (
                  <TableRow key={item.sessionId} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{item.displayName || 'Guest'}</Typography>
                      <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{item.maskedEmail || item.deviceType}</Typography>
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.sessionId}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <StatusLight status={item.sessionStatus === 'ACTIVE' ? 'green' : 'amber'} pulse={item.sessionStatus === 'ACTIVE'} />
                        <Typography sx={{ fontSize: '0.85rem' }}>{item.sessionStatus}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{new Date(item.lastActivityAt).toLocaleTimeString()}</TableCell>
                    <TableCell>{item.currentPage}</TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="contained" onClick={() => setSelectedSessionId(item.sessionId)}>Inspect 360</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {selectedSessionId && (
        <CustomerDetailsDrawer 
          sessionId={selectedSessionId} 
          onClose={() => setSelectedSessionId(null)} 
        />
      )}
    </Box>
  );
}
