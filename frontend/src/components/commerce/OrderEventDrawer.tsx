import React from 'react';
import { Drawer, Box, Typography, IconButton, Divider, Chip } from '@mui/material';
import { X, Activity, User, Monitor, Clock } from 'lucide-react';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { StatusLight, type StatusColor } from '../ui/StatusLight';

interface OrderEventDrawerProps {
  event: any | null;
  onClose: () => void;
}

export function OrderEventDrawer({ event, onClose }: OrderEventDrawerProps) {
  if (!event) return null;

  const isTransition = event.type === 'STATUS_TRANSITION';
  const stage = event.stage || 'UNKNOWN';
  const timestamp = event.at ? new Date(event.at) : null;

  const getStatusColor = (status: string): StatusColor => {
    if (status.includes('FAILED') || status.includes('CANCELLED')) return 'error';
    if (status.includes('COMPLETED') || status.includes('DELIVERED') || status.includes('DONE')) return 'success';
    if (status.includes('PROCESSING') || status.includes('ACTIVE') || status.includes('RUNNING')) return 'active';
    return 'warning'; // Pending, Created, etc.
  };

  return (
    <Drawer
      anchor="right"
      open={!!event}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { width: { xs: '100%', sm: 400 }, bgcolor: 'background.default', backgroundImage: 'none' }
        }
      }}
    >
      <Box sx={{ p: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Activity size={20} color="var(--primary-color)" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Event Details</Typography>
        </Box>
        <IconButton onClick={onClose} size="small"><X size={20} /></IconButton>
      </Box>

      <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <StatusLight status={getStatusColor(stage)} />
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{stage}</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Clock size={14} />
            {timestamp ? timestamp.toLocaleString() : 'Unknown Time'}
            {timestamp && ` (${safeFormatDistanceToNow(timestamp, 'Unknown time')})`}
          </Typography>
        </Box>

        <Divider />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Core Information</Typography>
          
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" color="text.secondary">Event Type</Typography>
            <Chip label={event.type} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
          </Box>
          
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" color="text.secondary">Event ID</Typography>
            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{event.id?.substring(0, 12)}...</Typography>
          </Box>

          {isTransition && event.previousStage && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Previous State</Typography>
              <Typography variant="body2">{event.previousStage}</Typography>
            </Box>
          )}

          {event.reason && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, bgcolor: 'background.paper', p: 1.5, borderRadius: 1, border: '1px solid var(--border-color)' }}>
              <Typography variant="caption" color="text.secondary">Reason / Details</Typography>
              <Typography variant="body2">{event.reason}</Typography>
            </Box>
          )}
        </Box>

        <Divider />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Context</Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Monitor size={16} color="var(--text-secondary)" />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Source Application</Typography>
              <Typography variant="body2">{event.source || 'Unknown'}</Typography>
            </Box>
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <User size={16} color="var(--text-secondary)" />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Actor</Typography>
              <Typography variant="body2">{event.operator || 'System'}</Typography>
            </Box>
          </Box>
        </Box>

        <Box sx={{ mt: 2, p: 2, bgcolor: 'rgba(255,152,0,0.1)', borderRadius: 1, border: '1px solid rgba(255,152,0,0.2)' }}>
          <Typography variant="caption" sx={{ color: 'warning.main', display: 'block' }}>
            Raw payloads and sensitive metadata are intentionally omitted from this view to comply with data privacy and security policies.
          </Typography>
        </Box>
      </Box>
    </Drawer>
  );
}
