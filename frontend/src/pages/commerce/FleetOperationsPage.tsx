import React from 'react';
import { Box, Typography, Card, CardContent, Alert } from '@mui/material';
import { Car, ShieldAlert } from 'lucide-react';

export function FleetOperationsPage() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <Car size={32} color="var(--accent-primary)" />
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Fleet & Worker Operations</Typography>
      </Box>

      <Alert severity="warning" icon={<ShieldAlert size={24} />} sx={{ bgcolor: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--status-amber)', color: 'text.primary', p: 3, '& .MuiAlert-message': { width: '100%' } }}>
        <Typography variant="h6" sx={{ mb: 1, fontWeight: 600 }}>Backend Capabilities Unavailable</Typography>
        <Typography variant="body1" sx={{ mb: 2 }}>
          The backend API architecture does not currently expose endpoints, data models, or DTOs for the following resources:
        </Typography>
        
        <Box component="ul" sx={{ pl: 3, mb: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <li><Typography variant="body2"><strong>Delivery Workers/Drivers:</strong> No personnel database or assignment relationships exist for deliveries.</Typography></li>
          <li><Typography variant="body2"><strong>Vehicles & Fleet:</strong> No vehicle inventory, state management, or telemetry endpoints exist.</Typography></li>
          <li><Typography variant="body2"><strong>Assignments:</strong> No logic exists to link a `trackingId` to a `driverId` or `vehicleId`.</Typography></li>
        </Box>
        
        <Typography variant="body2" color="text.secondary">
          As per strict data integrity rules (194, 195), no mock data, fabricated queues, or simulated map locations will be displayed. This page will remain in a safely degraded state until the backend team implements the required Fleet Management microservices.
        </Typography>
      </Alert>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        <Card className="glass-panel" sx={{ opacity: 0.6, pointerEvents: 'none' }}>
          <CardContent>
            <Typography variant="h6" color="text.disabled" sx={{ mb: 2 }}>Active Drivers</Typography>
            <Typography color="text.disabled" sx={{ fontStyle: 'italic' }}>Data unavailable</Typography>
          </CardContent>
        </Card>
        <Card className="glass-panel" sx={{ opacity: 0.6, pointerEvents: 'none' }}>
          <CardContent>
            <Typography variant="h6" color="text.disabled" sx={{ mb: 2 }}>Vehicle Inventory</Typography>
            <Typography color="text.disabled" sx={{ fontStyle: 'italic' }}>Data unavailable</Typography>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
