import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Button, CircularProgress, Divider, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions } from '@mui/material';
import { ShoppingCart, AlertTriangle, ArrowLeft } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { useNotificationStore } from '../../hooks/useNotificationStore';

import { useOrderInvestigation, useOrderTimeline, useOrderWorkflow, useCancelOrder } from '../../api/hooks/useCommerce';

import { OrderCurrentState } from '../../components/commerce/OrderCurrentState';
import { OrderLifecycleTimeline } from '../../components/commerce/OrderLifecycleTimeline';
import { OrderWorkflowRelationship } from '../../components/commerce/OrderWorkflowRelationship';
import { OrderTaskRelationship } from '../../components/commerce/OrderTaskRelationship';

export function OrderDetailsOpPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { recentEvents } = useGlobalEventsContext();
  const addNotification = useNotificationStore(state => state.addNotification);

  const { data: orderData, isLoading: load1, isError: err1 } = useOrderInvestigation(id);
  const { data: timelineData, isLoading: load2, isError: err2 } = useOrderTimeline(id);
  const { data: workflowData, isLoading: load3, isError: err3 } = useOrderWorkflow(id);

  const { mutate: cancelOrderMutate, isPending: isCancelling } = useCancelOrder();
  
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  // SSE Real-Time Targeted Invalidation (157)
  useEffect(() => {
    if (recentEvents.length > 0 && id) {
      const latestEvent = recentEvents[0] as any;
      if (latestEvent.orderId === id || latestEvent.businessReferenceId === id) {
        queryClient.invalidateQueries({ queryKey: ['order-details', id] });
        queryClient.invalidateQueries({ queryKey: ['order-timeline', id] });
        queryClient.invalidateQueries({ queryKey: ['order-workflow', id] });
      }
    }
  }, [recentEvents, id, queryClient]);

  if (load1) {
    return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  }

  if (err1 || !orderData) {
    return <Box sx={{ p: 4, color: 'error.main' }}>Failed to load order {id}</Box>;
  }

  const handleCancel = () => {
    if (!id || typeof orderData.version !== 'number') return;
    cancelOrderMutate({ orderId: id, version: orderData.version, reason: 'Operator requested cancellation' }, {
      onSuccess: () => {
        setCancelDialogOpen(false);
        addNotification({ type: 'success', message: 'Order cancellation requested.' });
      },
      onError: (err: any) => {
        addNotification({ type: 'error', message: err.response?.data?.message || 'Failed to cancel order.' });
      }
    });
  };

  const isCancellable = ['ORDER_CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'PAYMENT_PROCESSING', 'PAYMENT_COMPLETED', 'INVENTORY_RESERVING', 'PICKING', 'PACKING', 'PENDING_APPROVAL', 'PROCESSING', 'PAID'].includes(orderData.orderStatus);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: 6 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/orders')} color="inherit">
            Back
          </Button>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Order Investigation</Typography>
          <Typography variant="body1" sx={{ fontFamily: 'monospace', color: 'text.secondary', mt: 1 }}>
            {id}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button 
            variant="outlined" 
            color="error" 
            disabled={!isCancellable || isCancelling}
            onClick={() => setCancelDialogOpen(true)}
          >
            Cancel Order
          </Button>
        </Box>
      </Box>

      {/* Main Grid Layout (159 Responsive) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        {/* Left Column */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <OrderCurrentState orderData={orderData} isLoading={load1} isError={err1} />
          <OrderWorkflowRelationship workflowData={workflowData} isLoading={load3} isError={err3} />
          <OrderTaskRelationship workflowData={workflowData} isLoading={load3} isError={err3} />

          {/* Cart Contents */}
          <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
              <ShoppingCart size={20} color="var(--primary-color)" />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Cart Contents</Typography>
            </Box>
            
            {orderData.items?.length === 0 ? (
              <Typography color="text.secondary">No items in this order.</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {orderData.items?.map((item: any, i: number) => (
                  <Box key={i} sx={{ display: 'flex', gap: 3, alignItems: 'center', p: 2, bgcolor: 'background.default', borderRadius: 1, border: '1px solid var(--border-color)' }}>
                    <Box sx={{ width: 48, height: 48, bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ShoppingCart size={20} color="var(--text-secondary)" />
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.name || item.productName || item.productId}</Typography>
                      <Box sx={{ display: 'flex', gap: 3, mt: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">Qty: {item.quantity}</Typography>
                        <Typography variant="caption" color="text.secondary">Unit: ₹{(item.unitPrice || 0).toFixed(2)}</Typography>
                        <Typography variant="caption" color="text.secondary">Total: ₹{(item.lineTotal ?? ((item.quantity || 1) * (item.unitPrice || 0))).toFixed(2)}</Typography>
                      </Box>
                    </Box>
                  </Box>
                ))}
                
                <Divider sx={{ my: 1 }} />
                
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                  <Typography variant="caption" color="text.secondary">
                    {orderData.customerName ? `Customer: ${orderData.customerName} • ` : ''}
                    {orderData.paymentMethod ? `Payment: ${orderData.paymentMethod}` : ''}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Typography variant="body2" color="text.secondary">Order Total</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>₹{(orderData.totalAmount || 0).toFixed(2)}</Typography>
                  </Box>
                </Box>
              </Box>
            )}
          </Box>
        </Box>

        {/* Right Column */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <OrderLifecycleTimeline timelineData={timelineData} isLoading={load2} isError={err2} />
        </Box>
      </Box>

      <Dialog open={cancelDialogOpen} onClose={() => !isCancelling && setCancelDialogOpen(false)}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AlertTriangle color="var(--error-color)" size={20} />
          Confirm Order Cancellation
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to cancel order <strong>{id?.substring(0, 8)}...</strong>? This action will attempt to halt any active workflows and cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelDialogOpen(false)} disabled={isCancelling}>Keep Order</Button>
          <Button onClick={handleCancel} color="error" variant="contained" disabled={isCancelling}>
            {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
