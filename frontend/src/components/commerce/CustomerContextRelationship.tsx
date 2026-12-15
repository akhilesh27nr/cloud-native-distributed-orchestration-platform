import React from 'react';
import { Card, Typography, Box, CircularProgress, Chip } from '@mui/material';
import { Link2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCustomerSession, useCustomerCart, useAllOrders, useSessionActivity } from '../../api/hooks/useCommerce';

export function CustomerContextRelationship({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useCustomerSession(sessionId);
  const { data: cart, isLoading: cartLoading } = useCustomerCart(sessionId);
  const { data: ordersData, isLoading: ordersLoading } = useAllOrders({ sessionId });
  const { data: activityData, isLoading: activityLoading } = useSessionActivity(sessionId);

  const isLoading = sessionLoading || cartLoading || ordersLoading || activityLoading;

  const latestOrder = ordersData?.items?.[0];
  
  const checkoutEvents = activityData?.items?.filter((e: any) => 
    e.eventType === 'CHECKOUT_STARTED' || 
    e.eventType === 'ORDER_CREATED' || 
    e.eventType === 'ORDER_PROCESSING' || 
    e.eventType === 'ORDER_FAILED'
  ) || [];
  const latestCheckoutEvent = checkoutEvents.length > 0 ? checkoutEvents[0] : null;

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  if (isLoading) {
    return (
      <Card className="glass-panel" sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Card>
    );
  }

  const FlowNode = ({ label, id, isLink, linkPath, isActive }: { label: string, id?: string, isLink: boolean, linkPath?: string, isActive: boolean }) => (
    <Box 
      sx={{ 
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, 
        opacity: isActive ? 1 : 0.5,
        cursor: isLink && isActive ? 'pointer' : 'default',
        p: 1.5,
        borderRadius: 2,
        bgcolor: isLink && isActive ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
        '&:hover': isLink && isActive ? { bgcolor: 'rgba(255, 255, 255, 0.1)' } : {}
      }}
      onClick={() => isLink && isActive && linkPath && handleNavigate(linkPath)}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{label}</Typography>
      {id ? (
        <Typography sx={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'text.secondary' }}>{id.split('-')[0]}...</Typography>
      ) : (
        <Typography sx={{ fontSize: '0.75rem', color: 'text.disabled' }}>None</Typography>
      )}
    </Box>
  );

  return (
    <Card className="glass-panel" sx={{ p: 3, overflowX: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Link2 size={24} color="var(--accent-primary)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>User → Cart → Order Context</Typography>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minWidth: 600 }}>
        <FlowNode 
          label="Customer" 
          id={session?.customerId || 'Guest'} 
          isLink={false} 
          isActive={true} 
        />
        <ArrowRight size={20} color="var(--text-secondary)" />
        
        <FlowNode 
          label="Session" 
          id={sessionId} 
          isLink={false} 
          isActive={true} 
        />
        <ArrowRight size={20} color="var(--text-secondary)" />
        
        <FlowNode 
          label="Cart" 
          id={cart?.cartId} 
          isLink={false} 
          isActive={!!cart?.cartId} 
        />
        <ArrowRight size={20} color="var(--text-secondary)" />
        
        <FlowNode 
          label="Checkout" 
          id={latestCheckoutEvent?.eventType === 'CHECKOUT_STARTED' ? 'In Progress' : latestCheckoutEvent ? 'Done' : undefined} 
          isLink={false} 
          isActive={!!latestCheckoutEvent} 
        />
        <ArrowRight size={20} color="var(--text-secondary)" />
        
        <FlowNode 
          label="Order" 
          id={latestOrder?.orderId} 
          isLink={true} 
          linkPath={`/commerce/orders/${latestOrder?.orderId}`} 
          isActive={!!latestOrder} 
        />
        <ArrowRight size={20} color="var(--text-secondary)" />

        <FlowNode 
          label="Workflow" 
          id={latestOrder?.workflowExecutionId} 
          isLink={true} 
          linkPath={`/orchestration/workflows/${latestOrder?.workflowExecutionId}`} 
          isActive={!!latestOrder?.workflowExecutionId} 
        />
      </Box>
    </Card>
  );
}
