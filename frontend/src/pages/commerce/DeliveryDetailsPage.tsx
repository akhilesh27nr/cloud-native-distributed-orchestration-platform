import React, { useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardHeader, CardContent, Box, CircularProgress, Typography, IconButton } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Truck, AlertTriangle, ExternalLink } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { StatusLight } from '../../components/ui/StatusLight';

export function DeliveryDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lastEvent } = useGlobalEventsContext();

  const { data: delivery, isLoading, isError, error } = useQuery({
    queryKey: ['delivery', id],
    queryFn: async () => {
      if (!id) throw new Error('Tracking ID required');
      const { fetchDeliveryDetails } = await import('../../api/commerce');
      return fetchDeliveryDetails(id);
    },
    enabled: !!id
  });

  // Real-Time SSE (188)
  useEffect(() => {
    if (!lastEvent || !delivery) return;
    if (lastEvent.eventType.startsWith('DELIVERY_') || lastEvent.eventType.startsWith('ORDER_')) {
      if (lastEvent.businessReferenceId === id || lastEvent.orderId === delivery.orderId) {
        queryClient.invalidateQueries({ queryKey: ['delivery', id] });
      }
    }
  }, [lastEvent, id, delivery, queryClient]);

  if (isLoading) {
    return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  }

  if (isError || !delivery) {
    return <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading delivery details: {(error as any)?.message}</Box>;
  }

  const isTerminalFailure = ['FAILED_ATTEMPT', 'RETURNED', 'CANCELLED'].includes(delivery.currentStatus);

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton onClick={() => navigate('/commerce/deliveries')} sx={{ color: 'text.secondary' }}>
            <ArrowLeft />
          </IconButton>
          <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Truck color="var(--accent-primary)" />
            Live Tracking: {delivery.trackingId}
          </Typography>
        </Box>
      </Box>

      {/* Exception Panel (187) */}
      {isTerminalFailure && (
        <Card sx={{ bgcolor: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--status-red)' }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <AlertTriangle color="var(--status-red)" size={32} />
            <Box>
              <Typography variant="h6" color="error">Delivery Exception: {delivery.currentStatus.replace('_', ' ')}</Typography>
              <Typography color="text.secondary">
                The latest event notes indicate the reason for this failure. View the timeline below for details.
              </Typography>
            </Box>
          </CardContent>
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        {/* Basic Info & Relationship (183) */}
        <Card className="glass-panel" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Delivery Status</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box>
              <Typography color="text.secondary">Order ID</Typography>
              <Link to={`/commerce/orders/${delivery.orderId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 600 }}>
                {delivery.orderId}
              </Link>
            </Box>
            <Box>
              <Typography color="text.secondary">Package ID</Typography>
              <Link to={`/commerce/packages/${delivery.packageId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 600 }}>
                {delivery.packageId}
              </Link>
            </Box>
            <Box>
              <Typography color="text.secondary">Status</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StatusLight status={delivery.currentStatus === 'DELIVERED' ? 'green' : isTerminalFailure ? 'red' : 'amber'} />
                <Typography sx={{ fontWeight: 600 }}>{delivery.currentStatus}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography color="text.secondary">Workflow ID</Typography>
              <Typography sx={{ fontFamily: 'monospace' }}>{delivery.workflowExecutionId || 'N/A'}</Typography>
            </Box>
            
            <Box sx={{ gridColumn: '1 / -1', height: '1px', bgcolor: 'rgba(255,255,255,0.1)', my: 1 }} />
            
            <Box>
              <Typography color="text.secondary">Created At</Typography>
              <Typography>{new Date(delivery.createdAt || delivery.dispatchedAt).toLocaleString()}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Dispatched At</Typography>
              <Typography>{delivery.dispatchedAt ? new Date(delivery.dispatchedAt).toLocaleString() : 'N/A'}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Delivered At</Typography>
              <Typography>{delivery.deliveredAt ? new Date(delivery.deliveredAt).toLocaleString() : 'N/A'}</Typography>
            </Box>
          </Box>
        </Card>

        {/* Tracking & Coordinates */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Card className="glass-panel" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Telemetry & Coordinates</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
              <Box>
                <Typography color="text.secondary">Current Latitude</Typography>
                <Typography sx={{ fontFamily: 'monospace' }}>{delivery.currentLatitude?.toFixed(6) || 'Not reported'}</Typography>
              </Box>
              <Box>
                <Typography color="text.secondary">Current Longitude</Typography>
                <Typography sx={{ fontFamily: 'monospace' }}>{delivery.currentLongitude?.toFixed(6) || 'Not reported'}</Typography>
              </Box>
              <Box>
                <Typography color="text.secondary">Last Updated</Typography>
                <Typography>{delivery.lastLocationAt ? new Date(delivery.lastLocationAt).toLocaleString() : 'N/A'}</Typography>
              </Box>
              <Box>
                <Typography color="text.secondary">Current Status</Typography>
                <Typography sx={{ fontWeight: 600 }}>{delivery.currentStatus}</Typography>
              </Box>
            </Box>
          </Card>
        </Box>
      </Box>

      {/* Timeline (184) */}
      <Card className="glass-panel" sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Tracking Timeline</Typography>
        {(!delivery.timeline || delivery.timeline.length === 0) ? (
          <Typography color="text.secondary">No tracking events recorded yet.</Typography>
        ) : (
          <Box sx={{ position: 'relative', ml: 2, borderLeft: '2px solid rgba(255,255,255,0.1)', pl: 3, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {delivery.timeline.map((event: any, idx: number) => (
              <Box key={event.deliveryEventId} sx={{ position: 'relative' }}>
                {/* Timeline Dot */}
                <Box sx={{ position: 'absolute', width: 12, height: 12, borderRadius: '50%', bgcolor: 'var(--accent-primary)', left: -31, top: 4, border: '2px solid #0f172a' }} />
                
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{event.status}</Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                      {new Date(event.timestamp).toLocaleString()} • {event.source || 'SYSTEM'}
                    </Typography>
                  </Box>
                </Box>
                
                {/* Event Details */}
                {(event.locationName || event.notes) && (
                  <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1, border: '1px solid rgba(255,255,255,0.05)' }}>
                    {event.locationName && (
                      <Typography sx={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 1, mb: event.notes ? 0.5 : 0 }}>
                        📍 {event.locationName}
                      </Typography>
                    )}
                    {event.notes && (
                      <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                        📝 {event.notes}
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        )}
      </Card>
    </Box>
  );
}
