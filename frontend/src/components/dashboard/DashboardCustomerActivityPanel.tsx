import React, { useMemo } from 'react';
import { Box, Typography, Chip, Tooltip } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { Users, Info } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { useNavigate } from 'react-router-dom';

export function DashboardCustomerActivityPanel() {
  const navigate = useNavigate();
  const { recentEvents } = useGlobalEventsContext();

  const customerEvents = useMemo(() => {
    return recentEvents.filter((e: any) => e.sourceApplication === 'SHOPSPHERE');
  }, [recentEvents]);

  const handleEventClick = (event: any) => {
    if (event.customerId) {
      navigate('/customers/live');
    } else if (event.orderId) {
      navigate(`/orders/${event.orderId}`);
    }
  };

  const renderEventContext = (event: any) => {
    const parts = [];
    if (event.customerName) {
      parts.push(`User: ${event.customerName}`);
    } else if (event.customerId) {
      parts.push(`Customer: ${event.customerId.substring(0, 8)}...`);
    } else if (event.sessionId) {
      parts.push(`Session: ${event.sessionId.substring(0, 8)}...`);
    }
    const meta = event.metadata || event.payload || {};
    if (meta.currentAction) {
      parts.push(meta.currentAction);
    } else if (meta.productName) {
      parts.push(meta.productName);
    } else if (meta.currentPage || meta.currentUrl) {
      parts.push(`Page: ${meta.currentPage || meta.currentUrl}`);
    }
    if (event.orderId) {
      parts.push(
        <Box component="span" key="order" sx={{ display: 'inline-flex', alignItems: 'center' }}>
          Order: <Typography component="span" variant="caption" sx={{ color: 'primary.main', ml: 0.5, cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }} onClick={(e) => { e.stopPropagation(); navigate(`/orders/${event.orderId}`); }}>{event.orderNumber || `${event.orderId.substring(0, 8)}...`}</Typography>
        </Box>
      );
    }
    return parts.length > 0 ? parts.reduce((prev, curr) => [prev, ' | ', curr] as any) : 'Anonymous / System';
  };

  return (
    <DashboardSection
      title="Live Customer Activity"
      icon={<Users size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
      action={
        <Tooltip title="Hydrated from recent storefront events and updated live via SSE stream.">
          <Info size={16} color="var(--text-secondary)" />
        </Tooltip>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 400, overflowY: 'auto' }}>
        {customerEvents.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography color="text.secondary">No live customer events yet.</Typography>
          </Box>
        ) : (
          customerEvents.map((event: any, index) => {
            const key = event.id || event.eventId || `${event.eventType}-${event.timestamp}-${index}`;
            const timestamp = event.timestamp ? new Date(event.timestamp) : new Date();
            
            return (
              <Box 
                key={key} 
                onClick={() => handleEventClick(event)}
                sx={{ 
                  p: 1.5, 
                  borderBottom: '1px solid var(--border-color)',
                  cursor: event.customerId || event.orderId ? 'pointer' : 'default',
                  '&:hover': (event.customerId || event.orderId) ? { bgcolor: 'action.hover' } : {},
                  transition: 'background-color 0.2s'
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip 
                      label={event.eventType} 
                      size="small" 
                      color="primary"
                      variant="outlined"
                      sx={{ '.MuiChip-label': { px: 1, fontSize: '0.7rem' } }}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {safeFormatDistanceToNow(timestamp, 'Just now')}
                  </Typography>
                </Box>
                <Box sx={{ mt: 1 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                    {renderEventContext(event)}
                  </Typography>
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </DashboardSection>
  );
}
