import React, { useState } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DashboardSection } from './DashboardSection';
import { Server } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';
import { useWorkers } from '../../api/hooks/useWorkers';

export function DashboardWorkerSummary() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch up to 100 workers to categorize their status
  const { data: workersList, isLoading, isError } = useWorkers({ size: 100 });
  
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['workers'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const handleNavigate = () => {
    navigate(`/operations/workers`);
  };

  const activeWorkers = workersList?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'BUSY', 'FULL'].includes(w.status)).length || 0;
  const idleWorkers = workersList?.items?.filter((w: any) => w.status === 'IDLE').length || 0;
  const offlineWorkers = workersList?.items?.filter((w: any) => w.status === 'OFFLINE').length || 0;

  const SummaryItem = ({ label, count, color }: { label: string, count?: number, color: any }) => (
    <Box 
      onClick={handleNavigate}
      sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        p: 1.5,
        borderRadius: 1,
        cursor: 'pointer',
        '&:hover': { bgcolor: 'action.hover' },
        borderBottom: '1px solid var(--border-color)'
      }}
    >
      <Chip label={label} size="small" color={color} />
      <Typography variant="h6" sx={{ fontWeight: 600 }}>{count ?? 0}</Typography>
    </Box>
  );

  return (
    <DashboardSection
      title="Live Worker Summary"
      icon={<Server size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
        <SummaryItem label="ACTIVE" count={activeWorkers} color="primary" />
        <SummaryItem label="IDLE" count={idleWorkers} color="warning" />
        <SummaryItem label="OFFLINE" count={offlineWorkers} color="error" />
      </Box>
    </DashboardSection>
  );
}
