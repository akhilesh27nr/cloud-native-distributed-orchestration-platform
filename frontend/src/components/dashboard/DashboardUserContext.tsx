import React from 'react';
import { Box, Typography, Chip, Avatar, Grid } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { ShieldCheck, User } from 'lucide-react';
import { keycloak } from '../../app/providers/AuthProvider';
import { useAppStore } from '../../hooks/useAppStore';

export function DashboardUserContext() {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  const tokenParsed = keycloak.tokenParsed as any;
  const username = tokenParsed?.preferred_username || 'Unknown Operator';
  const email = tokenParsed?.email || 'No email provided';
  const roles = tokenParsed?.realm_access?.roles || [];
  
  // Filter out noisy default keycloak roles if desired, or show all
  const displayRoles = roles.filter((r: string) => !r.includes('default-roles') && r !== 'offline_access' && r !== 'uma_authorization');

  return (
    <DashboardSection
      title="Operator Context"
      icon={<ShieldCheck size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
    >
      <Box sx={{ p: 2, bgcolor: 'background.paper', borderRadius: 1 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 48, height: 48 }}>
                <User size={24} />
              </Avatar>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{username}</Typography>
                <Typography variant="body2" color="text.secondary">{email}</Typography>
              </Box>
            </Box>
          </Grid>
          
          <Grid size={{ xs: 12, sm: 6, md: 8 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 80 }}>Roles:</Typography>
                {displayRoles.length > 0 ? (
                  displayRoles.map((role: string) => (
                    <Chip key={role} label={role} size="small" variant="outlined" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">No explicit roles</Typography>
                )}
              </Box>
              
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 80 }}>Tenant ID:</Typography>
                <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{tenantId || 'Global'}</Typography>
              </Box>

              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 80 }}>Namespace:</Typography>
                <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{namespaceId || 'default'}</Typography>
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Box>
    </DashboardSection>
  );
}
