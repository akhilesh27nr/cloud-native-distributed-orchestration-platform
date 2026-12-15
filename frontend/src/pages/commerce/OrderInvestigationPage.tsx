import React, { useState } from 'react';
import { Box, Typography, Card, TextField, Button, CircularProgress, Chip, Grid, Divider, Alert } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchOrderInvestigation, fetchOrderTimeline, fetchAllDeliveries, fetchAllPackages, fetchAllOrders, fetchCustomerSession, fetchOrderWorkflow } from '../../api/commerce';
import { getWorkflowExecution, getWorkflowGraph } from '../../api/workflows';
import { getTaskExecutions } from '../../api/tasks';
import { Search, User, MonitorSmartphone, ShoppingCart, CreditCard, Warehouse, Settings, Package, Truck, Activity, AlertTriangle, AlertCircle, XCircle } from 'lucide-react';

function GraphNode({ title, icon, data, highlight }: { title: string, icon: React.ReactNode, data: any, highlight?: boolean }) {
  if (!data) return null;

  return (
    <Card sx={{ p: 2, minWidth: 220, bgcolor: highlight ? 'rgba(var(--status-red-rgb), 0.1)' : 'rgba(255,255,255,0.03)', border: highlight ? '1px solid var(--status-red)' : '1px solid rgba(255,255,255,0.08)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, borderBottom: '1px solid rgba(255,255,255,0.1)', pb: 1 }}>
        {icon}
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{title}</Typography>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.8rem', color: 'text.secondary' }}>
        {Object.entries(data).map(([k, v]) => (
           <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between' }}>
             <span>{k}:</span>
             <span style={{ fontWeight: 500, color: 'white', fontFamily: 'monospace' }}>{String(v)}</span>
           </Box>
        ))}
      </Box>
    </Card>
  );
}

export function OrderInvestigationPage() {
  const [searchInput, setSearchInput] = useState('');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const { data: orders } = useQuery({ queryKey: ['orders-search'], queryFn: () => fetchAllOrders(), enabled: searchInput.length > 0 });
  const { data: deliveries } = useQuery({ queryKey: ['deliveries-search'], queryFn: () => fetchAllDeliveries(), enabled: searchInput.startsWith('TRK-') });
  const { data: packages } = useQuery({ queryKey: ['packages-search'], queryFn: () => fetchAllPackages(), enabled: searchInput.startsWith('PKG-') });

  const handleSearch = () => {
    let resolvedId = null;
    const s = searchInput.trim();
    if (s.startsWith('ORD-') || (!s.startsWith('TRK-') && !s.startsWith('PKG-') && s.length > 10)) {
      resolvedId = s;
    } else if (s.startsWith('TRK-')) {
      const d = deliveries?.items?.find((x: any) => x.trackingId === s);
      if (d) resolvedId = d.orderId;
    } else if (s.startsWith('PKG-')) {
      const p = packages?.items?.find((x: any) => x.packageId === s);
      if (p) resolvedId = p.orderId;
    } else {
      const o = orders?.items?.find((x: any) => x.sessionId === s || x.customerId === s || x.workflowExecutionId === s);
      if (o) resolvedId = o.orderId;
    }
    
    if (resolvedId) setActiveOrderId(resolvedId);
    else alert('Could not resolve to an Order ID. Try an exact ORD- ID.');
  };

  const { data: order, isLoading: isOrderLoading } = useQuery({
    queryKey: ['investigation', activeOrderId],
    queryFn: () => fetchOrderInvestigation(activeOrderId!),
    enabled: !!activeOrderId
  });

  const { data: timelineData } = useQuery({
    queryKey: ['order-timeline', activeOrderId],
    queryFn: () => fetchOrderTimeline(activeOrderId!),
    enabled: !!activeOrderId
  });

  const { data: session } = useQuery({
    queryKey: ['investigation-session', order?.sessionId],
    queryFn: () => fetchCustomerSession(order!.sessionId),
    enabled: !!order?.sessionId
  });

  const { data: workflowExecution } = useQuery({
    queryKey: ['investigation-workflow', order?.workflowExecutionId],
    queryFn: () => getWorkflowExecution(order!.workflowExecutionId),
    enabled: !!order?.workflowExecutionId
  });

  const { data: workflowGraph } = useQuery({
    queryKey: ['investigation-graph', order?.workflowExecutionId],
    queryFn: () => getWorkflowGraph(order!.workflowExecutionId),
    enabled: !!order?.workflowExecutionId
  });

  const relatedPackage = packages?.items?.find((p: any) => p.orderId === activeOrderId) || { packageId: 'Unavailable', packageStatus: 'Unavailable', approvalStatus: 'Unavailable', dispatchStatus: 'Unavailable' };
  const relatedDelivery = deliveries?.items?.find((d: any) => d.orderId === activeOrderId) || { trackingId: 'Unavailable', currentStatus: 'Unavailable' };
  const orderDetails = order || {};

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, height: '100%', overflowY: 'auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Search size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Order 360 & Investigation</Typography>
        </Box>
      </Box>

      <Card className="glass-panel" sx={{ p: 3, display: 'flex', gap: 2, alignItems: 'center' }}>
        <TextField 
          label="Search by Order ID, Session ID, Tracking ID, Package ID..." 
          fullWidth 
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          sx={{ input: { color: 'white' } }}
        />
        <Button variant="contained" size="large" onClick={handleSearch} sx={{ minWidth: 120 }}>Investigate</Button>
      </Card>

      {isOrderLoading && <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>}

      {activeOrderId && order && (
        <Grid container spacing={3}>
          {/* Order 360 Workspace & Fulfillment Progress */}
          <Grid size={{ xs: 12 }}>
            <Card className="glass-panel" sx={{ p: 3, bgcolor: 'rgba(10,10,10,0.8)' }}>
              <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <ShoppingCart size={20} /> Order 360 Detail
              </Typography>
              
              <Grid container spacing={2} sx={{ mb: 4 }}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
                    <Box><Typography color="text.secondary">Order ID</Typography><span style={{ fontFamily: 'monospace' }}>{orderDetails.orderId}</span></Box>
                    <Box><Typography color="text.secondary">Customer</Typography>{session?.displayName || orderDetails.customerId || 'Guest'}</Box>
                    <Box><Typography color="text.secondary">Creation Time</Typography>{new Date(orderDetails.createdAt || Date.now()).toLocaleString()}</Box>
                    <Box><Typography color="text.secondary">Item Count</Typography>{orderDetails.items?.length || 0}</Box>
                    <Box><Typography color="text.secondary">Total</Typography>${orderDetails.totalAmount?.toFixed(2) || '0.00'}</Box>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
                    <Box>
                      <Typography color="text.secondary">Order Status</Typography>
                      <Chip label={orderDetails.orderStatus} size="small" color={orderDetails.orderStatus?.includes('FAIL') ? 'error' : 'default'} />
                    </Box>
                    <Box>
                      <Typography color="text.secondary">Payment Status</Typography>
                      <Chip label={orderDetails.paymentStatus || 'Unavailable'} size="small" />
                    </Box>
                    <Box>
                      <Typography color="text.secondary">Workflow State</Typography>
                      <Chip label={workflowExecution?.status || orderDetails.workflowStatus || 'Unavailable'} size="small" />
                    </Box>
                    <Box>
                      <Typography color="text.secondary">Delivery State</Typography>
                      <Chip label={relatedDelivery?.currentStatus || 'Unavailable'} size="small" />
                    </Box>
                  </Box>
                </Grid>
              </Grid>

              <Divider sx={{ my: 3, borderColor: 'rgba(255,255,255,0.1)' }} />

              <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Warehouse size={20} /> Fulfillment Progress
              </Typography>
              
              <Box sx={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                <GraphNode title="Order State" icon={<ShoppingCart size={18} />} data={{ Status: orderDetails.orderStatus }} highlight={orderDetails.orderStatus?.includes('FAIL')} />
                <GraphNode title="Package State" icon={<Package size={18} />} data={{ ID: relatedPackage?.packageId, Status: relatedPackage?.packageStatus }} highlight={relatedPackage?.packageStatus === 'FAILED'} />
                <GraphNode title="Packing State" icon={<Package size={18} />} data={{ Status: relatedPackage?.packageStatus || 'Unavailable' }} />
                <GraphNode title="Approval State" icon={<Settings size={18} />} data={{ Status: relatedPackage?.approvalStatus || 'Unavailable' }} />
                <GraphNode title="Dispatch State" icon={<Truck size={18} />} data={{ Status: relatedPackage?.dispatchStatus || 'Unavailable' }} />
                <GraphNode title="Delivery Tracking" icon={<Truck size={18} />} data={{ ID: relatedDelivery?.trackingId, Status: relatedDelivery?.currentStatus || 'Unavailable' }} highlight={relatedDelivery?.currentStatus === 'FAILED'} />
              </Box>
            </Card>
          </Grid>

          {/* End-to-End Timeline */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Card className="glass-panel" sx={{ p: 3, height: '100%', bgcolor: 'rgba(10,10,10,0.8)', overflowY: 'auto', maxHeight: 500 }}>
              <Typography variant="h6" sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Activity size={20} /> End-to-End Timeline
              </Typography>
              
              {timelineData?.timeline?.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', position: 'relative', pl: 2 }}>
                  <Box sx={{ position: 'absolute', left: '22px', top: '10px', bottom: '10px', width: '1px', bgcolor: 'rgba(255,255,255,0.2)' }} />
                  {timelineData.timeline.map((event: any, i: number) => {
                    const isError = event.stage?.includes('FAIL') || event.stage?.includes('ERROR');
                    return (
                      <Box key={i} sx={{ display: 'flex', gap: 2, position: 'relative', zIndex: 1, mb: 3 }}>
                        <Box sx={{ mt: 0.5, bgcolor: 'var(--bg-primary)', p: 0.2, borderRadius: '50%', color: isError ? 'var(--status-red)' : 'var(--accent-primary)' }}>
                          {isError ? <XCircle size={16} /> : <Activity size={16} />}
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{event.stage.replace(/_/g, ' ')}</Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace' }}>{new Date(event.at).toLocaleString()}</Typography>
                          {event.source && <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', textTransform: 'uppercase', mt: 0.5 }}>Source: {event.source}</Typography>}
                          {event.resourceId && <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', fontFamily: 'monospace' }}>ID: {event.resourceId}</Typography>}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Typography color="text.secondary" sx={{ fontStyle: 'italic' }}>Timeline events unavailable.</Typography>
              )}
            </Card>
          </Grid>

          {/* Workflow Trace & Failures */}
          <Grid size={{ xs: 12, md: 8 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {/* Trace */}
              <Card className="glass-panel" sx={{ p: 3, bgcolor: 'rgba(10,10,10,0.8)' }}>
                <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Settings size={20} /> Order → Workflow Trace
                </Typography>
                {workflowExecution ? (
                  <Box sx={{ fontSize: '0.85rem' }}>
                    <Box sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1, mb: 1, borderLeft: '3px solid var(--accent-primary)' }}>
                      <Typography sx={{ fontWeight: 600 }}>Workflow Execution</Typography>
                      <Box sx={{ display: 'flex', gap: 4, mt: 0.5, color: 'text.secondary', fontFamily: 'monospace' }}>
                        <span>ID: {workflowExecution.id}</span>
                        <span>State: {workflowExecution.status}</span>
                      </Box>
                    </Box>
                    {(workflowGraph?.nodes?.length ?? 0) > 0 ? (
                       <Box sx={{ ml: 4, display: 'flex', flexDirection: 'column', gap: 1 }}>
                         {workflowGraph!.nodes!.map((node: any) => (
                           <Box key={node.id} sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.03)', borderRadius: 1, borderLeft: `3px solid ${node.status === 'FAILED' ? 'var(--status-red)' : 'rgba(255,255,255,0.2)'}` }}>
                             <Typography sx={{ fontWeight: 600 }}>Task: {node.label}</Typography>
                             <Box sx={{ display: 'flex', gap: 4, mt: 0.5, color: 'text.secondary', fontFamily: 'monospace' }}>
                               <span>State: {node.status}</span>
                               {node.workerId && <span>Worker: {node.workerId}</span>}
                             </Box>
                           </Box>
                         ))}
                       </Box>
                    ) : (
                      <Typography color="text.secondary" sx={{ ml: 4, mt: 1, fontStyle: 'italic' }}>Tasks trace unavailable.</Typography>
                    )}
                  </Box>
                ) : (
                  <Typography color="text.secondary" sx={{ fontStyle: 'italic' }}>Workflow trace unavailable.</Typography>
                )}
              </Card>

              {/* Failures */}
              <Card className="glass-panel" sx={{ p: 3, bgcolor: 'rgba(var(--status-red-rgb), 0.05)', border: '1px solid rgba(var(--status-red-rgb), 0.3)' }}>
                <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1, color: 'var(--status-red)' }}>
                  <AlertTriangle size={20} /> Order Failure Impact
                </Typography>
                {orderDetails.orderStatus?.includes('FAIL') || workflowExecution?.status === 'FAILED' ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: '0.85rem' }}>
                    {workflowExecution?.status === 'FAILED' && (
                      <Alert severity="error" sx={{ bgcolor: 'rgba(var(--status-red-rgb), 0.1)', color: '#fff' }}>
                        <strong>Failed Workflow:</strong> {workflowExecution.id}
                        {workflowExecution.failureMessage && <Box sx={{ mt: 1, fontFamily: 'monospace' }}>Error: {workflowExecution.failureMessage}</Box>}
                      </Alert>
                    )}
                    {workflowGraph?.nodes?.filter((n: any) => n.status === 'FAILED').map((node: any) => (
                      <Alert severity="error" sx={{ bgcolor: 'rgba(var(--status-red-rgb), 0.1)', color: '#fff' }} key={node.id}>
                        <strong>Failed Task:</strong> {node.label}
                        {node.workerId && <Box sx={{ mt: 1, fontFamily: 'monospace' }}>Worker: {node.workerId}</Box>}
                      </Alert>
                    ))}
                    {relatedPackage?.packageStatus === 'FAILED' && (
                      <Alert severity="error" sx={{ bgcolor: 'rgba(var(--status-red-rgb), 0.1)', color: '#fff' }}>
                        <strong>Package Failure:</strong> {relatedPackage.packageId}
                      </Alert>
                    )}
                  </Box>
                ) : (
                  <Typography color="text.secondary">No active failures detected.</Typography>
                )}
              </Card>

            </Box>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
