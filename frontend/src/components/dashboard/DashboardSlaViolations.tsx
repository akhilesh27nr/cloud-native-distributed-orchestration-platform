import React from 'react';
import { Box, Typography, Chip, IconButton } from '@mui/material';
import { Clock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSlaAnalytics } from '../../api/hooks/useAnalytics';
import { DashboardSection } from './DashboardSection';
import { formatAge } from '../../utils/formatters';

export function DashboardSlaViolations() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch, isFetching } = useSlaAnalytics();

  const handleRefresh = () => {
    refetch();
  };

  const hasViolations = data && (data.taskViolations?.length > 0 || data.workflowViolations?.length > 0);

  return (
    <DashboardSection
      title="Long-Running Operations (SLA Exceeded)"
      icon={<Clock size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={!isLoading && !isError && !hasViolations}
      error={error as Error}
      onRefresh={handleRefresh}
      isRefreshing={isFetching}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {data?.workflowViolations?.map((wv: any) => (
          <Box 
            key={wv.id}
            sx={{ 
              p: 1.5, 
              border: '1px solid var(--border-color)', 
              borderRadius: 1,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              bgcolor: 'error.lighter'
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Chip label="WORKFLOW" size="small" color="error" sx={{ height: 20, fontSize: '0.65rem' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>
                  {wv.id.substring(0, 8)}...
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                SLA: {Math.floor(wv.sla_seconds / 60)}m | Duration: {Math.floor(wv.duration / 60)}m
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => navigate(`/orchestration/workflows/${wv.id}`)}>
              <ArrowRight size={16} />
            </IconButton>
          </Box>
        ))}

        {data?.taskViolations?.map((tv: any) => (
          <Box 
            key={tv.id}
            sx={{ 
              p: 1.5, 
              border: '1px solid var(--border-color)', 
              borderRadius: 1,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              bgcolor: 'warning.lighter'
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Chip label="TASK" size="small" color="warning" sx={{ height: 20, fontSize: '0.65rem' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>
                  {tv.id.substring(0, 8)}...
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                SLA: {Math.floor(tv.sla_seconds / 60)}m | Duration: {Math.floor(tv.duration / 60)}m
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => navigate(`/orchestration/tasks/${tv.id}`)}>
              <ArrowRight size={16} />
            </IconButton>
          </Box>
        ))}
      </Box>
    </DashboardSection>
  );
}
