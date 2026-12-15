import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Button } from '@mui/material';
import { ArrowLeft } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCustomerSession } from '../../api/hooks/useCommerce';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

import { CustomerProfileSummary } from '../../components/commerce/CustomerProfileSummary';
import { CustomerOrderHistorySummary } from '../../components/commerce/CustomerOrderHistorySummary';
import { CustomerActivityTimeline } from '../../components/commerce/CustomerActivityTimeline';
import { CustomerCartSummary } from '../../components/commerce/CustomerCartSummary';
import { CheckoutStateVisibility } from '../../components/commerce/CheckoutStateVisibility';
import { CustomerContextRelationship } from '../../components/commerce/CustomerContextRelationship';

export function CustomerSessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lastEvent } = useGlobalEventsContext();
  
  const { data: session, isLoading, isError, error } = useCustomerSession(id);

  // Real-time Targeted Invalidation (Item 168)
  useEffect(() => {
    if (!lastEvent || !id) return;
    
    // Check if the event applies to this specific session/customer
    const matchesSession = lastEvent.sessionId === id;
    const matchesCustomer = session?.customerId && lastEvent.customerId === session.customerId;
    
    if (matchesSession || matchesCustomer) {
      // Selectively invalidate caches
      if (lastEvent.eventType.includes('CART') || lastEvent.eventType.includes('PRODUCT_')) {
        queryClient.invalidateQueries({ queryKey: ['cart', id] });
      }
      if (lastEvent.eventType.includes('ORDER') || lastEvent.eventType.includes('CHECKOUT')) {
        queryClient.invalidateQueries({ queryKey: ['all-orders'] });
        queryClient.invalidateQueries({ queryKey: ['order-details'] });
      }
      if (lastEvent.eventType.includes('USER_') || lastEvent.eventType.includes('SECURITY_')) {
        queryClient.invalidateQueries({ queryKey: ['session', id] });
      }
      // Always invalidate activity feed if it matches this session
      queryClient.invalidateQueries({ queryKey: ['session-activity', id] });
    }
  }, [lastEvent, id, session?.customerId, queryClient]);

  if (!id) return <div>Invalid Session ID</div>;

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1600, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
        <Button startIcon={<ArrowLeft />} onClick={() => navigate('/commerce')} sx={{ color: 'text.secondary' }}>
          Back to Operations
        </Button>
        <Typography variant="h4" sx={{ fontWeight: 700, ml: 2 }}>
          Customer & Cart Intelligence
        </Typography>
      </Box>

      {/* Cross-sectional graph context */}
      <Box sx={{ width: '100%' }}>
        <CustomerContextRelationship sessionId={id} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '350px 1fr' }, gap: 3 }}>
        {/* Left Column: Timeline */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <CustomerActivityTimeline sessionId={id} />
        </Box>

        {/* Right Column: Profiles, Carts, Orders, Checkout */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <CustomerProfileSummary session={session} isLoading={isLoading} isError={isError} error={error} />
          
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1fr 1fr' }, gap: 3 }}>
            <CustomerCartSummary sessionId={id} />
            <CheckoutStateVisibility sessionId={id} />
          </Box>

          <CustomerOrderHistorySummary sessionId={id} />
        </Box>
      </Box>
    </Box>
  );
}
