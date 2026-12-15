import React from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { KPICard } from '../ui/KPICard';
import type { StatusColor } from '../ui/StatusLight';

interface DashboardKPIProps {
  title: string;
  value?: number | string;
  isLoading: boolean;
  isError: boolean;
  error?: any;
  route?: string;
  status?: StatusColor;
}

export function DashboardKPI({ title, value, isLoading, isError, error, route, status }: DashboardKPIProps) {
  const navigate = useNavigate();

  // If there's an error, check if it's a 404 or backend unsupported error.
  const isUnavailable = isError && (error?.response?.status === 404 || error?.message?.includes('Network Error'));

  const handleClick = () => {
    if (route && !isLoading && !isUnavailable) {
      navigate(route);
    }
  };

  let displayValue: string | number = '-';
  if (isLoading) {
    displayValue = '...';
  } else if (isUnavailable) {
    displayValue = 'Unavailable';
  } else if (isError) {
    displayValue = 'Error';
  } else if (value !== undefined) {
    displayValue = value;
  }

  return (
    <Box 
      onClick={handleClick}
      sx={{ 
        cursor: route && !isUnavailable ? 'pointer' : 'default',
        transition: 'transform 0.2s',
        '&:hover': route && !isUnavailable ? {
          transform: 'translateY(-2px)'
        } : {},
        height: '100%',
        display: 'flex'
      }}
    >
      {isLoading ? (
        <Box sx={{ p: 2, minWidth: 180, width: '100%', border: '1px solid var(--border-color)', borderRadius: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{title}</Typography>
          <Skeleton variant="text" width="60%" height={40} />
        </Box>
      ) : (
        <Box sx={{ width: '100%' }}>
          <KPICard 
            title={title} 
            value={displayValue} 
            status={isUnavailable ? 'offline' : (isError ? 'error' : status)}
          />
        </Box>
      )}
    </Box>
  );
}
