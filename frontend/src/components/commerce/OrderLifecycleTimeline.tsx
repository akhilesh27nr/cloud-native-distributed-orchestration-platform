import React, { useState } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import { Clock } from 'lucide-react';
import { StatusLight, type StatusColor } from '../ui/StatusLight';
import { OrderEventDrawer } from './OrderEventDrawer';

interface OrderLifecycleTimelineProps {
  timelineData: any;
  isLoading: boolean;
  isError: boolean;
}

export function OrderLifecycleTimeline({ timelineData, isLoading, isError }: OrderLifecycleTimelineProps) {
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);

  if (isLoading) return <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box>;
  if (isError || !timelineData) return <Box sx={{ p: 3, color: 'error.main' }}>Failed to load lifecycle tracking</Box>;

  const timeline = timelineData.timeline || [];

  const getStatusColor = (status: string): StatusColor => {
    if (!status) return 'default';
    if (status.includes('FAILED') || status.includes('CANCELLED') || status.includes('ERROR')) return 'error';
    if (status.includes('COMPLETED') || status.includes('DELIVERED') || status.includes('SUCCESS') || status.includes('DONE')) return 'success';
    if (status.includes('PROCESSING') || status.includes('ACTIVE') || status.includes('RUNNING')) return 'active';
    return 'warning';
  };

  return (
    <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4 }}>
        <Clock size={20} color="var(--text-secondary)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>Lifecycle Tracking</Typography>
      </Box>

      <Box sx={{ position: 'relative', pl: 2 }}>
        {/* Timeline Line */}
        <Box sx={{ position: 'absolute', left: 23, top: 12, bottom: 20, width: 2, bgcolor: 'var(--border-color)', zIndex: 0 }} />
        
        {timeline.length === 0 ? (
          <Typography color="text.secondary">No events recorded.</Typography>
        ) : (
          timeline.map((event: any, index: number) => {
            const isLast = index === timeline.length - 1;
            const statusColor = getStatusColor(event.stage);
            const isPending = event.type === 'STATUS_TRANSITION' && event.stage === 'PENDING';
            
            return (
              <Box 
                key={event.id || index} 
                onClick={() => setSelectedEvent(event)}
                sx={{ 
                  display: 'flex', 
                  gap: 3, 
                  mb: isLast ? 0 : 4, 
                  position: 'relative', 
                  zIndex: 1,
                  cursor: 'pointer',
                  '&:hover .event-card': { bgcolor: 'action.hover' }
                }}
              >
                <Box sx={{ mt: 0.5, bgcolor: 'background.default', borderRadius: '50%', p: 0.5 }}>
                  <StatusLight status={statusColor} pulse={statusColor === 'active'} />
                </Box>
                
                <Box className="event-card" sx={{ display: 'flex', flexDirection: 'column', flex: 1, p: 1.5, borderRadius: 1, transition: 'background-color 0.2s', ml: -1.5 }}>
                  <Typography 
                    variant="body2" 
                    sx={{ fontWeight: 600, color: isPending ? 'text.secondary' : 'text.primary' }}
                  >
                    {event.stage || 'Unknown Event'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {event.type} {event.at && `• ${new Date(event.at).toLocaleTimeString()}`}
                  </Typography>
                </Box>
              </Box>
            );
          })
        )}
      </Box>
      <OrderEventDrawer event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </Box>
  );
}
