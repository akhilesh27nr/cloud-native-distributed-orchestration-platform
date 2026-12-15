import React from 'react';
import { Drawer, Box, Typography, IconButton } from '@mui/material';
import { X } from 'lucide-react';
import { LoadingState } from './LoadingState';
import { ApiErrorState } from './ApiErrorState';

interface DetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  children: React.ReactNode;
  width?: number | string;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  isLoading = false,
  error = null,
  onRetry,
  children,
  width = 600
}) => {
  return (
    <Drawer 
      anchor="right" 
      open={open} 
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: width },
            bgcolor: 'var(--bg-primary)',
            borderLeft: '1px solid var(--border-subtle)',
            backgroundImage: 'none'
          }
        }
      }}
    >
      <Box 
        sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          p: 3,
          borderBottom: '1px solid var(--border-subtle)',
          bgcolor: 'var(--bg-panel)'
        }}
      >
        <Box>
          <Typography variant="h6" component="h2" sx={{ color: 'text.primary', fontWeight: 600 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: 'monospace' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton 
          onClick={onClose}
          size="small"
          aria-label="Close details panel"
          sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,0.1)' } }}
        >
          <X size={20} />
        </IconButton>
      </Box>

      <Box sx={{ p: 3, flex: 1, overflowY: 'auto' }}>
        {isLoading ? (
          <LoadingState variant="skeleton" skeletonCount={5} />
        ) : error ? (
          <ApiErrorState 
            title="Failed to load details" 
            message={error.message || 'An unknown error occurred'} 
            onRetry={onRetry} 
          />
        ) : (
          children
        )}
      </Box>
    </Drawer>
  );
};
