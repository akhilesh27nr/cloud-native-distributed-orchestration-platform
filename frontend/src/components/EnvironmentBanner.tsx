import React from 'react';
import { Box, Typography } from '@mui/material';

export const EnvironmentBanner: React.FC = () => {
  const env = import.meta.env.VITE_ENVIRONMENT || 'production';
  const tenant = import.meta.env.VITE_PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
  const namespace = import.meta.env.VITE_PLATFORM_NAMESPACE_ID || 'afcd4bb1-cc15-4d99-ac8b-b247a4ccf7b0';

  const getColor = () => {
    switch (env.toLowerCase()) {
      case 'development': return '#4caf50';
      case 'test': return '#ff9800';
      case 'staging': return '#9c27b0';
      case 'production': return '#f44336';
      default: return '#333';
    }
  };

  return (
    <Box 
      sx={{ 
        bgcolor: getColor(), 
        color: 'white', 
        textAlign: 'center', 
        py: 0.5,
        px: 2,
        display: 'flex',
        justifyContent: 'center',
        gap: 4,
        fontSize: '0.85rem',
        fontWeight: 'bold',
        position: 'sticky',
        top: 0,
        zIndex: 9999
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 'inherit' }}>
        ENV: {env.toUpperCase()}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 'inherit' }}>
        TENANT: {tenant}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 'inherit' }}>
        NAMESPACE: {namespace}
      </Typography>
    </Box>
  );
};
