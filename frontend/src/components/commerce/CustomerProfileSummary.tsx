import React from 'react';
import { Card, Typography, Box, CircularProgress, Chip } from '@mui/material';
import { User } from 'lucide-react';
import { StatusLight } from '../ui/StatusLight';

export function CustomerProfileSummary({ session, isLoading, isError, error }: { session: any, isLoading: boolean, isError: boolean, error: any }) {
  if (isLoading) {
    return (
      <Card className="glass-panel" sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Card>
    );
  }

  if (isError || !session) {
    return (
      <Card className="glass-panel" sx={{ p: 3 }}>
        <Typography color="error">Customer information unavailable. {error?.message}</Typography>
      </Card>
    );
  }

  return (
    <Card className="glass-panel" sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <User size={24} color="var(--accent-primary)" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>Customer Profile</Typography>
        <Chip 
          label={session.sessionStatus} 
          size="small" 
          color={session.sessionStatus === 'ACTIVE' ? 'success' : 'default'} 
          sx={{ ml: 'auto' }}
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 3, fontSize: '0.85rem' }}>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Name</Typography>
          <Typography sx={{ fontWeight: 500 }}>{session.displayName || 'Guest'}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Email</Typography>
          <Typography sx={{ fontFamily: 'monospace' }}>{session.maskedEmail || 'Not provided'}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Account Type</Typography>
          <Typography>{session.accountType || 'GUEST'}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Customer ID</Typography>
          <Typography sx={{ fontFamily: 'monospace', color: session.customerId ? 'inherit' : 'text.secondary' }}>
            {session.customerId || 'Unregistered'}
          </Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Authentication</Typography>
          <Typography>{session.authenticationMethod}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Device / Browser</Typography>
          <Typography>{session.deviceType} / {session.browser}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Current Page</Typography>
          <Typography>{session.currentPage || '/'}</Typography>
        </Box>
        <Box>
          <Typography color="text.secondary" sx={{ mb: 0.5 }}>Last Activity</Typography>
          <Typography>{session.lastActivityAt ? new Date(session.lastActivityAt).toLocaleString() : 'Unknown'}</Typography>
        </Box>
      </Box>
    </Card>
  );
}
