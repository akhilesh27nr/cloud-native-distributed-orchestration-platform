import React, { useState } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { Database } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';
import { usePlatformStatus } from '../../api/hooks/useSystem';

export function DashboardInfraSummary() {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, isError, error } = usePlatformStatus();
  
  const isUnavailable = isError && ((error as any)?.response?.status === 404 || (error as any)?.message?.includes('Network Error'));

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['platform-status'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const getStatusColor = (status: string) => {
    const s = String(status).toUpperCase();
    if (s.includes('UP') || s.includes('HEALTHY') || s.includes('OK')) return 'success';
    if (s.includes('DOWN') || s.includes('UNAVAILABLE') || s.includes('ERROR')) return 'error';
    return 'warning';
  };

  const renderServices = () => {
    if (!data) return null;
    
    // If it's an array of { service, status }
    if (Array.isArray(data)) {
      return data.map((item: any, i: number) => (
        <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid var(--border-color)' }}>
          <Typography>{item.name || item.service || item.id || `Service ${i}`}</Typography>
          <Chip label={item.status || 'UNKNOWN'} size="small" color={getStatusColor(item.status)} />
        </Box>
      ));
    }
    
    // If it's an object { 'serviceName': 'UP' } or numeric summary metrics
    if (typeof data === 'object') {
      const keys = Object.keys(data);
      
      if (keys.length === 0) {
        return <Typography color="text.secondary" sx={{ p: 1 }}>No platform metrics available.</Typography>;
      }

      const formatLabel = (k: string) =>
        k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());

      return keys.map((key) => {
        const val = data[key];
        if (typeof val === 'number') {
          return (
            <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, borderBottom: '1px solid var(--border-color)' }}>
              <Typography variant="body2">{formatLabel(key)}</Typography>
              <Chip label={val.toLocaleString()} size="small" color={key === 'onlineWorkers' && val > 0 ? 'success' : 'primary'} variant="outlined" />
            </Box>
          );
        }
        if (typeof val === 'string' || (val && typeof val.status === 'string')) {
          const statusStr = typeof val === 'string' ? val : val.status;
          return (
            <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid var(--border-color)' }}>
              <Typography>{formatLabel(key)}</Typography>
              <Chip label={statusStr || 'UNKNOWN'} size="small" color={getStatusColor(statusStr)} />
            </Box>
          );
        }
        return null;
      });
    }

    return <Typography color="text.secondary">Unrecognized health format.</Typography>;
  };

  return (
    <DashboardSection
      title="Live Infrastructure Summary"
      icon={<Database size={20} />}
      isLoading={isLoading}
      isError={isError && !isUnavailable}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      {isUnavailable ? (
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: 150 }}>
          <Typography color="text.secondary">
            Unavailable: Backend health API missing
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', mt: 1 }}>
          {renderServices()}
        </Box>
      )}
    </DashboardSection>
  );
}
