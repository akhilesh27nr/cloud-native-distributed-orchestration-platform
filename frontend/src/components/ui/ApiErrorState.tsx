import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { ServerCrash, RefreshCw } from 'lucide-react';

interface ApiErrorStateProps {
  title?: string;
  message?: string;
  error?: unknown;
  onRetry?: () => void;
}

export const ApiErrorState: React.FC<ApiErrorStateProps> = ({
  title = 'Unable to Load Data',
  message,
  error,
  onRetry
}) => {
  const displayMessage =
    message ||
    (error instanceof Error ? error.message : undefined) ||
    'We encountered a problem while trying to fetch the requested information.';
  return (
    <Box 
      sx={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        py: 6,
        px: 3,
        textAlign: 'center',
        bgcolor: 'rgba(244, 63, 94, 0.05)',
        border: '1px solid rgba(244, 63, 94, 0.2)',
        borderRadius: 2,
        maxWidth: 600,
        margin: '0 auto'
      }}
      role="alert"
    >
      <ServerCrash size={48} className="text-rose-500 mb-4" />
      <Typography variant="h6" color="error" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {displayMessage}
      </Typography>
      
      {onRetry && (
        <Button 
          variant="outlined" 
          color="error" 
          startIcon={<RefreshCw size={16} />}
          onClick={onRetry}
          sx={{ borderRadius: '20px' }}
        >
          Try Again
        </Button>
      )}
    </Box>
  );
};
