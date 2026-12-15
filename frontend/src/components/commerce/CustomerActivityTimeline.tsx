import React from 'react';
import { Card, Typography, Box, CircularProgress } from '@mui/material';
import { Activity } from 'lucide-react';
import { useSessionActivity } from '../../api/hooks/useCommerce';

export function CustomerActivityTimeline({ sessionId }: { sessionId: string }) {
  const { data, isLoading, isError, error } = useSessionActivity(sessionId);

  return (
    <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%', maxHeight: 600 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, flexShrink: 0 }}>
        <Activity size={24} color="var(--accent-primary)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>Real-Time Activity</Typography>
      </Box>

      {isLoading ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <CircularProgress />
        </Box>
      ) : isError ? (
        <Box sx={{ flexGrow: 1, color: 'var(--status-red)' }}>
          Activity feed unavailable. {error?.message}
        </Box>
      ) : data?.items?.length === 0 ? (
        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <Typography color="text.secondary">No activity logged.</Typography>
        </Box>
      ) : (
        <Box sx={{ overflowY: 'auto', pr: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {data?.items?.map((event: any) => (
            <Box key={event.eventId} sx={{ position: 'relative', pl: 3, '&::before': { content: '""', position: 'absolute', left: 0, top: 12, bottom: -20, width: 2, bgcolor: 'var(--border-subtle)', zIndex: 0 }, '&:last-child::before': { display: 'none' } }}>
              <Box sx={{ position: 'absolute', left: -4, top: 12, width: 10, height: 10, borderRadius: '50%', bgcolor: 'var(--accent-primary)', zIndex: 1 }} />
              <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{event.eventType}</Typography>
              <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5 }}>{new Date(event.timestamp).toLocaleString()}</Typography>
              {event.payload && (
                <Box sx={{ bgcolor: 'rgba(0,0,0,0.2)', p: 1, borderRadius: 1, mt: 0.5 }}>
                  <Typography sx={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'text.secondary', wordBreak: 'break-all' }}>
                    {event.payload}
                  </Typography>
                </Box>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
}
