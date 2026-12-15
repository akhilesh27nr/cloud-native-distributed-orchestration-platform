import React from 'react';
import { Box, Typography, Card, Button } from '@mui/material';
import { LoadingState } from '../ui/LoadingState';
import { ApiErrorState } from '../ui/ApiErrorState';
import { EmptyState } from '../ui/EmptyState';

interface DashboardSectionProps {
  title: string;
  icon?: React.ReactNode;
  isLoading: boolean;
  isError: boolean;
  error?: any;
  isEmpty: boolean;
  onRetry?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export function DashboardSection({
  title,
  icon,
  isLoading,
  isError,
  error,
  isEmpty,
  onRetry,
  onRefresh,
  emptyTitle = 'No data available',
  emptyDescription = 'There is no data to display in this section.',
  children,
  action,
}: DashboardSectionProps) {
  return (
    <Card className="glass-panel" sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {icon}
          <Typography variant="h6" component="h2">{title}</Typography>
        </Box>
        {action && <Box>{action}</Box>}
      </Box>

      <Box sx={{ flexGrow: 1, position: 'relative', minHeight: 200, display: 'flex', flexDirection: 'column' }}>
        {isLoading ? (
          <LoadingState message="Loading section data..." />
        ) : isError ? (
          <ApiErrorState 
            error={error}
            onRetry={onRetry ?? onRefresh}
            message={`Failed to load ${title.toLowerCase()}.`}
          />
        ) : isEmpty ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
          />
        ) : (
          <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
            {children}
          </Box>
        )}
      </Box>
    </Card>
  );
}
