import React from 'react';
import { Box, CircularProgress, Skeleton, Typography } from '@mui/material';

interface LoadingStateProps {
  message?: string;
  variant?: 'spinner' | 'skeleton';
  skeletonCount?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ 
  message = 'Loading data...', 
  variant = 'spinner',
  skeletonCount = 3 
}) => {
  if (variant === 'skeleton') {
    return (
      <Box sx={{ width: '100%', p: 2 }}>
        {Array.from(new Array(skeletonCount)).map((_, index) => (
          <Skeleton 
            key={index} 
            animation="wave" 
            height={60} 
            sx={{ mb: 1, bgcolor: 'rgba(255, 255, 255, 0.05)' }} 
          />
        ))}
      </Box>
    );
  }

  return (
    <Box 
      sx={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        py: 8, 
        width: '100%' 
      }}
      role="status"
      aria-label="Loading"
    >
      <CircularProgress size={40} thickness={4} sx={{ color: 'var(--accent-primary)', mb: 2 }} />
      <Typography variant="body2" color="text.secondary">
        {message}
      </Typography>
    </Box>
  );
};
