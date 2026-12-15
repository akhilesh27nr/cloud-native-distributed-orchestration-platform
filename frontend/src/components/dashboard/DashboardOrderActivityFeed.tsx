import React, { useMemo } from 'react';
import { Box, Typography, Chip, Tooltip } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { ShoppingCart, Info } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { useNavigate } from 'react-router-dom';

export function DashboardOrderActivityFeed() {
  const navigate = useNavigate();
  const { recentEvents } = useGlobalEventsContext();

  const orderEvents = useMemo(() => {
    return recentEvents.filter((e: any) => e.businessReferenceType === 'ORDER' || e.orderId);
  }, [recentEvents]);

  const handleEventClick = (event: any) => {
    if (event.orderId) {
      navigate(`/orders/${event.orderId}`);
    } else if (event.businessReferenceId && event.businessReferenceType === 'ORDER') {
      navigate(`/orders/${event.businessReferenceId}`);
    }
  };

  return (
    <DashboardSection
      title="Live Order Activity"
      icon={<ShoppingCart size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
      action={
        <Tooltip title="Hydrated from recent order events and updated live via SSE stream.">
          <Info size={16} color="var(--text-secondary)" />
        </Tooltip>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 400, overflowY: 'auto' }}>
        {orderEvents.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography color="text.secondary">No live order events yet.</Typography>
          </Box>
        ) : (
          orderEvents.map((event: any, index) => {
            const key = event.id || event.eventId || `${event.eventType}-${event.timestamp}-${index}`;
            const timestamp = event.timestamp ? new Date(event.timestamp) : new Date();
            const orderId = event.orderId || (event.businessReferenceType === 'ORDER' ? event.businessReferenceId : null);
            
            return (
              <Box 
                key={key} 
                onClick={() => handleEventClick(event)}
                sx={{ 
                  p: 1.5, 
                  borderBottom: '1px solid var(--border-color)',
                  cursor: orderId ? 'pointer' : 'default',
                  '&:hover': orderId ? { bgcolor: 'action.hover' } : {},
                  transition: 'background-color 0.2s'
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip 
                      label={event.eventType} 
                      size="small" 
                      color="secondary"
                      variant="outlined"
                      sx={{ '.MuiChip-label': { px: 1, fontSize: '0.7rem' } }}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {safeFormatDistanceToNow(timestamp, 'Just now')}
                  </Typography>
                </Box>
                <Box sx={{ mt: 1 }}>
                  {orderId && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                      Order ID: {orderId.substring(0, 8)}...
                    </Typography>
                  )}
                  {event.metadata && event.metadata.previousStatus && event.metadata.newStatus && (
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                      {event.metadata.previousStatus} → {event.metadata.newStatus}
                    </Typography>
                  )}
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </DashboardSection>
  );
}
