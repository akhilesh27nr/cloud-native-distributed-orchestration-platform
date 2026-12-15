import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardHeader, CardContent, Box, CircularProgress, Typography, IconButton, Button, Alert, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { useDeliveryDetails, useDispatchPackage } from '../../api/hooks/useCommerce';
import { ArrowLeft, Send, CheckCircle2 } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { StatusLight } from '../../components/ui/StatusLight';
import { useNotificationStore } from '../../hooks/useNotificationStore';

export function DispatchDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { recentEvents } = useGlobalEventsContext();
  const lastEvent = recentEvents[0];
  const addNotification = useNotificationStore(state => state.addNotification);

  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: delivery, isLoading, isError, error, refetch } = useDeliveryDetails(id);
  const dispatchMutation = useDispatchPackage();

  // Real-Time SSE (198)
  useEffect(() => {
    if (!lastEvent || !delivery) return;
    if (lastEvent.eventType.startsWith('DELIVERY_') || lastEvent.eventType.startsWith('SHIPMENT_')) {
      const evt = lastEvent as any;
      if (evt.businessReferenceId === id || evt.orderId === delivery.orderId) {
        refetch();
      }
    }
  }, [lastEvent, id, delivery, refetch]);

  if (isLoading) {
    return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  }

  if (isError || !delivery) {
    return <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading dispatch details: {(error as any)?.message}</Box>;
  }

  const handleDispatch = () => {
    dispatchMutation.mutate({
      orderId: delivery.orderId,
      packageId: delivery.packageId,
      trackingId: delivery.trackingId
    }, {
      onSuccess: () => {
        addNotification({ type: 'success', message: 'Package successfully dispatched.' });
        setConfirmOpen(false);
      },
      onError: (err: any) => {
        addNotification({ type: 'error', message: err.message || 'Failed to dispatch package.' });
        setConfirmOpen(false);
      }
    });
  };

  const isDispatched = delivery.currentStatus !== 'AWAITING_DISPATCH';

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton onClick={() => navigate('/commerce/dispatch')} sx={{ color: 'text.secondary' }}>
            <ArrowLeft />
          </IconButton>
          <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Send color="var(--accent-primary)" />
            Dispatch: {delivery.trackingId}
          </Typography>
        </Box>
        {/* Actions (197) */}
        {!isDispatched && (
          <Button 
            variant="contained" 
            color="primary" 
            startIcon={dispatchMutation.isPending ? <CircularProgress size={16} /> : <CheckCircle2 />} 
            onClick={() => setConfirmOpen(true)}
            disabled={dispatchMutation.isPending}
          >
            Handover to Carrier
          </Button>
        )}
      </Box>

      {/* Dispatch Confirmation Dialog */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle>Confirm Package Dispatch</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to dispatch package <strong>{delivery.packageId}</strong> to the carrier? 
            This will mark the delivery status as DISPATCHED and trigger carrier notifications.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)} color="inherit" disabled={dispatchMutation.isPending}>Cancel</Button>
          <Button onClick={handleDispatch} color="primary" variant="contained" disabled={dispatchMutation.isPending}>
            Confirm Dispatch
          </Button>
        </DialogActions>
      </Dialog>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        {/* Core Relationships (196) */}
        <Card className="glass-panel" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Dispatch Relationship</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box>
              <Typography color="text.secondary">Order ID</Typography>
              <Link to={`/orders/${delivery.orderId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 600 }}>
                {delivery.orderId}
              </Link>
            </Box>
            <Box>
              <Typography color="text.secondary">Package ID</Typography>
              <Link to={`/packaging/${delivery.packageId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 600 }}>
                {delivery.packageId}
              </Link>
            </Box>
            <Box>
              <Typography color="text.secondary">Status</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StatusLight status={delivery.currentStatus === 'AWAITING_DISPATCH' ? 'amber' : 'green'} />
                <Typography sx={{ fontWeight: 600 }}>{delivery.currentStatus}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography color="text.secondary">Created At</Typography>
              <Typography>{new Date(delivery.createdAt || delivery.dispatchedAt).toLocaleString()}</Typography>
            </Box>
          </Box>
        </Card>

        {/* Delivery Location & Progress */}
        <Card className="glass-panel" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Telemetry Summary</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box>
              <Typography color="text.secondary">Delivery ID</Typography>
              <Typography sx={{ fontFamily: 'monospace' }}>{delivery.deliveryId || id}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Dispatched At</Typography>
              <Typography>{delivery.dispatchedAt ? new Date(delivery.dispatchedAt).toLocaleString() : 'Pending dispatch'}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Last Known Coordinates</Typography>
              <Typography sx={{ fontFamily: 'monospace' }}>
                {delivery.currentLatitude != null && delivery.currentLongitude != null
                  ? `${delivery.currentLatitude.toFixed(4)}, ${delivery.currentLongitude.toFixed(4)}`
                  : 'Awaiting telemetry'}
              </Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Events Logged</Typography>
              <Typography sx={{ fontWeight: 600 }}>{delivery.timeline?.length || 0}</Typography>
            </Box>
          </Box>
        </Card>
      </Box>

      {/* Timeline Reference */}
      <Card className="glass-panel" sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Dispatch History</Typography>
        {(!delivery.timeline || delivery.timeline.length === 0) ? (
          <Typography color="text.secondary">No events recorded.</Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {delivery.timeline.map((ev: any) => (
              <Box key={ev.deliveryEventId} sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>{ev.status}</Typography>
                <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{new Date(ev.timestamp).toLocaleString()}</Typography>
              </Box>
            ))}
          </Box>
        )}
      </Card>
    </Box>
  );
}
