import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { Box, CircularProgress, Typography } from '@mui/material';

export const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({ children, roles }) => {
  const { isAuthenticated, isInitialized, login, roles: userRoles } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      // Automatically prompt login if not authenticated
      login();
    }
  }, [isInitialized, isAuthenticated, login]);

  if (!isInitialized) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', bgcolor: '#0f172a' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2, color: '#94a3b8' }}>Initializing Platform Security...</Typography>
      </Box>
    );
  }

  if (!isAuthenticated) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', bgcolor: '#0f172a' }}>
        <Typography variant="h5" sx={{ mb: 2, color: '#f8fafc' }}>Authentication Required</Typography>
        <Typography sx={{ color: '#94a3b8' }}>Redirecting to secure login...</Typography>
      </Box>
    );
  }

  if (roles && roles.length > 0) {
    const hasRequiredRole = roles.some(req =>
      userRoles.some(userRole => userRole.toUpperCase() === req.toUpperCase())
    );
    if (!hasRequiredRole) {
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', bgcolor: '#0f172a' }}>
          <Typography variant="h4" sx={{ mb: 2, color: '#ef4444' }}>Access Denied</Typography>
          <Typography sx={{ color: '#94a3b8' }}>You do not have the required permissions to view this page.</Typography>
        </Box>
      );
    }
  }

  return <>{children}</>;
};
