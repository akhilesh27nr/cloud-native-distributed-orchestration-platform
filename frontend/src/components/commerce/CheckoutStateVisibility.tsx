import React from 'react';
import { Card, Typography, Box, CircularProgress, Chip } from '@mui/material';
import { CreditCard } from 'lucide-react';
import { useSessionActivity } from '../../api/hooks/useCommerce';

export function CheckoutStateVisibility({ sessionId }: { sessionId: string }) {
  const { data, isLoading, isError, error } = useSessionActivity(sessionId);

  // Derive checkout state from the session activity feed
  const checkoutEvents = data?.items?.filter((e: any) => 
    e.eventType === 'CHECKOUT_STARTED' || 
    e.eventType === 'ORDER_CREATED' || 
    e.eventType === 'ORDER_PROCESSING' || 
    e.eventType === 'ORDER_FAILED'
  ) || [];

  const latestCheckoutEvent = checkoutEvents.length > 0 ? checkoutEvents[0] : null;

  return (
    <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <CreditCard size={24} color="var(--accent-primary)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>Checkout State</Typography>
      </Box>

      {isLoading ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <CircularProgress />
        </Box>
      ) : isError ? (
        <Box sx={{ flexGrow: 1, color: 'var(--status-red)', p: 2 }}>
          Checkout state unavailable. {error?.message}
        </Box>
      ) : !latestCheckoutEvent ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 150 }}>
          <Typography color="text.secondary">No checkout activity detected.</Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 2, fontSize: '0.85rem' }}>
          <Box>
            <Typography color="text.secondary" sx={{ mb: 0.5 }}>Current State</Typography>
            <Chip 
              label={latestCheckoutEvent.eventType} 
              size="small" 
              color={latestCheckoutEvent.eventType.includes('FAILED') ? 'error' : latestCheckoutEvent.eventType === 'CHECKOUT_STARTED' ? 'warning' : 'success'} 
            />
          </Box>
          <Box>
            <Typography color="text.secondary" sx={{ mb: 0.5 }}>Timestamp</Typography>
            <Typography>{new Date(latestCheckoutEvent.timestamp).toLocaleString()}</Typography>
          </Box>
          {latestCheckoutEvent.orderId && (
            <Box>
              <Typography color="text.secondary" sx={{ mb: 0.5 }}>Related Order ID</Typography>
              <Typography sx={{ fontFamily: 'monospace' }}>{latestCheckoutEvent.orderId}</Typography>
            </Box>
          )}
          {latestCheckoutEvent.eventType.includes('FAILED') && latestCheckoutEvent.payload && (
            <Box>
              <Typography color="text.secondary" sx={{ mb: 0.5 }}>Failure Reason</Typography>
              <Typography sx={{ color: 'var(--status-red)', wordBreak: 'break-all' }}>
                {latestCheckoutEvent.payload}
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Card>
  );
}
