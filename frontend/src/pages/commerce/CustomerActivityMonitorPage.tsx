import React, { useMemo, useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, IconButton, Collapse } from '@mui/material';
import { Activity, ChevronDown, ChevronRight, MousePointerClick } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function CustomerActivityMonitorPage() {
  const { recentEvents: events } = useGlobalEventsContext();
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter events coming from ShopSphere
  const customerEvents = useMemo(() => {
    return events
      .filter((e: any) => e.sourceApplication === 'SHOPSPHERE' || ['USER_LOGGED_IN', 'PRODUCT_VIEWED', 'CART_UPDATED', 'CHECKOUT_STARTED'].includes(e.type))
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 100);
  }, [events]);

  const getEventColor = (type: string) => {
    if (type.includes('LOGGED_IN')) return 'success';
    if (type.includes('LOGGED_OUT')) return 'default';
    if (type.includes('ORDER')) return 'primary';
    if (type.includes('CART')) return 'warning';
    if (type.includes('CHECKOUT')) return 'secondary';
    return 'default';
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, height: '100%', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Activity size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Real-Time Customer Activity</Typography>
        </Box>
        <Chip label={`${customerEvents.length} Recent Events`} color="primary" />
      </Box>

      <Card className="glass-panel" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TableContainer sx={{ flexGrow: 1, overflow: 'auto' }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow sx={{ '& th': { bgcolor: 'rgba(20,20,20,0.95)' } }}>
                <TableCell width={50}></TableCell>
                <TableCell>Time</TableCell>
                <TableCell>Event Type</TableCell>
                <TableCell>Session / Customer</TableCell>
                <TableCell>Reference</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {customerEvents.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4 }}>Listening for live customer activity...</TableCell></TableRow>
              )}
              {customerEvents.map((evt: any) => {
                const metadata = evt.payload ? (typeof evt.payload === 'string' ? JSON.parse(evt.payload) : evt.payload) : {};
                const isExpanded = !!expandedRows[evt.id];

                return (
                  <React.Fragment key={evt.id}>
                    <TableRow hover sx={{ '& > *': { borderBottom: 'unset' } }}>
                      <TableCell>
                        <IconButton size="small" onClick={() => toggleRow(evt.id)}>
                          {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                        </IconButton>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>{new Date(evt.timestamp).toLocaleTimeString()}</TableCell>
                      <TableCell>
                        <Chip label={evt.type} size="small" color={getEventColor(evt.type) as any} variant="outlined" icon={<MousePointerClick size={14} />} />
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {evt.sessionId || metadata.sessionId || '-'}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>
                        {metadata.orderId ? `Order: ${metadata.orderId}` : metadata.productId ? `Product: ${metadata.productId}` : '-'}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={5}>
                        <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                          <Box sx={{ margin: 1, p: 2, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}>
                            <Typography variant="subtitle2" gutterBottom component="div">Event Payload</Typography>
                            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2, fontSize: '0.8rem' }}>
                              {Object.entries(metadata).map(([k, v]) => (
                                <Box key={k}>
                                  <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>{k}</Typography>
                                  <span style={{ wordBreak: 'break-all' }}>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                                </Box>
                              ))}
                            </Box>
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
      </Card>
    </Box>
  );
}
