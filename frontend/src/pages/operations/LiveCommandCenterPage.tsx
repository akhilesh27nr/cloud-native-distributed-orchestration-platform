import React, { useMemo } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { Activity, Radio, Workflow, Box as BoxIcon, ShoppingCart, User, Truck, CreditCard } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';

export function LiveCommandCenterPage() {
  const { recentEvents: events, connectionState, categorizedEvents } = useGlobalEventsContext();

  const getStatusColor = (status: string | undefined) => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED': case 'TIMED_OUT': return 'error';
      case 'RUNNING': return 'primary';
      case 'CANCELLED': return 'warning';
      default: return 'default';
    }
  };

  const getShopSphereColor = (type: string) => {
    if (type.includes('LOGGED_IN')) return 'success';
    if (type.includes('LOGGED_OUT')) return 'default';
    if (type.includes('ORDER')) return 'primary';
    if (type.includes('CART')) return 'warning';
    if (type.includes('CHECKOUT')) return 'secondary';
    if (type.includes('PAYMENT')) return 'success';
    if (type.includes('DELIVERY')) return 'info';
    return 'default';
  };

  const recentWorkflows = useMemo(() => {
    return categorizedEvents.workflow.slice(0, 8);
  }, [categorizedEvents.workflow]);

  const recentTasks = useMemo(() => {
    return events.filter((e: any) => e.eventType === 'TASK_STATUS_UPDATED').slice(0, 8);
  }, [events]);

  const shopSphereEvents = useMemo(() => {
    return events
      .filter((e: any) => e.sourceApplication === 'SHOPSPHERE' || ['USER_LOGGED_IN', 'PRODUCT_VIEWED', 'CART_UPDATED', 'CHECKOUT_STARTED', 'ORDER_CREATED'].includes(e.type))
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [events]);

  const logisticsEvents = useMemo(() => {
    return events
      .filter((e: any) => e.type.startsWith('PACKAGE_') || e.type.startsWith('DELIVERY_'))
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [events]);

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, height: '100%', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Radio size={28} color="var(--accent-primary)" className={connectionState === 'CONNECTED' ? 'animate-pulse' : ''} />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>E-Commerce ↔ Orchestrator SOC Terminal</Typography>
        </Box>
        <Chip 
          label={connectionState} 
          color={connectionState === 'CONNECTED' ? 'success' : connectionState === 'CONNECTING' ? 'warning' : 'error'} 
          icon={<StatusLight status={connectionState === 'CONNECTED' ? 'green' : connectionState === 'CONNECTING' ? 'amber' : 'red'} pulse={connectionState === 'CONNECTED'} />}
          variant="outlined" 
        />
      </Box>

      {/* KPI Row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'var(--status-blue)' }}>{events.length}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Live Events / sec</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'var(--status-green)' }}>{categorizedEvents.workflow.length}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Active Workflows</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'var(--status-amber)' }}>
            {events.filter((e: any) => e.type === 'ORDER_CREATED').length}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Orders Processing</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
            {events.filter((e: any) => e.type.startsWith('USER_')).length}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Active Users</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'var(--status-red)' }}>{categorizedEvents.worker.length}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'uppercase', mt: 1 }}>Active Workers</Typography>
        </Card>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, flexGrow: 1, overflow: 'hidden' }}>
        {/* Left Column: E-Commerce */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
          
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
              <ShoppingCart size={18} /> ShopSphere Activity Feed
            </Typography>
            <Card className="glass-panel" sx={{ flexGrow: 1, overflow: 'hidden' }}>
              <TableContainer sx={{ maxHeight: 250 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { bgcolor: 'rgba(20,20,20,0.95)' } }}>
                      <TableCell>Time</TableCell>
                      <TableCell>Event</TableCell>
                      <TableCell>Session/ID</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {shopSphereEvents.length === 0 && (
                      <TableRow><TableCell colSpan={3} align="center" sx={{ py: 2 }}>Waiting for customer activity...</TableCell></TableRow>
                    )}
                    {shopSphereEvents.map((evt: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(evt.timestamp).toLocaleTimeString()}</TableCell>
                        <TableCell><Chip label={evt.type} size="small" color={getShopSphereColor(evt.type) as any} variant="outlined" /></TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{evt.sessionId || evt.payload?.orderId || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Truck size={18} /> Logistics & Fulfillment
            </Typography>
            <Card className="glass-panel" sx={{ flexGrow: 1, overflow: 'hidden' }}>
              <TableContainer sx={{ maxHeight: 250 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { bgcolor: 'rgba(20,20,20,0.95)' } }}>
                      <TableCell>Time</TableCell>
                      <TableCell>Update</TableCell>
                      <TableCell>Reference</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {logisticsEvents.length === 0 && (
                      <TableRow><TableCell colSpan={3} align="center" sx={{ py: 2 }}>Waiting for logistics updates...</TableCell></TableRow>
                    )}
                    {logisticsEvents.map((evt: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(evt.timestamp).toLocaleTimeString()}</TableCell>
                        <TableCell><Chip label={evt.type} size="small" color="primary" variant="outlined" /></TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{evt.payload?.orderId || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          </Box>

        </Box>

        {/* Right Column: Orchestration */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
          
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Workflow size={18} /> Live Workflow Executions
            </Typography>
            <Card className="glass-panel" sx={{ flexGrow: 1, overflow: 'hidden' }}>
              <TableContainer sx={{ maxHeight: 250 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { bgcolor: 'rgba(20,20,20,0.95)' } }}>
                      <TableCell>Time</TableCell>
                      <TableCell>Workflow ID</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentWorkflows.length === 0 && (
                      <TableRow><TableCell colSpan={3} align="center" sx={{ py: 2 }}>Waiting for workflow events...</TableCell></TableRow>
                    )}
                    {recentWorkflows.map((evt: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(evt.timestamp || Date.now()).toLocaleTimeString()}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{evt.workflowExecutionId || '-'}</TableCell>
                        <TableCell><Chip label={evt.status || 'UPDATE'} size="small" color={getStatusColor(evt.status)} variant="outlined" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
              <BoxIcon size={18} /> Live Worker Tasks
            </Typography>
            <Card className="glass-panel" sx={{ flexGrow: 1, overflow: 'hidden' }}>
              <TableContainer sx={{ maxHeight: 250 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { bgcolor: 'rgba(20,20,20,0.95)' } }}>
                      <TableCell>Time</TableCell>
                      <TableCell>Task ID</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentTasks.length === 0 && (
                      <TableRow><TableCell colSpan={3} align="center" sx={{ py: 2 }}>Waiting for task events...</TableCell></TableRow>
                    )}
                    {recentTasks.map((evt: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(evt.timestamp || Date.now()).toLocaleTimeString()}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{evt.taskExecutionId || '-'}</TableCell>
                        <TableCell><Chip label={evt.status || 'UPDATE'} size="small" color={getStatusColor(evt.status)} variant="outlined" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          </Box>

        </Box>
      </Box>
    </Box>
  );
}
