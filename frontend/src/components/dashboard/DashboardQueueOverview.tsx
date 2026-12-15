import React from 'react';
import { Box, Typography, Chip, Tooltip, CircularProgress, Alert } from '@mui/material';
import { Database, AlertTriangle } from 'lucide-react';
import { useQueueAnalytics } from '../../api/hooks/useAnalytics';
import { DashboardSection } from './DashboardSection';

export function DashboardQueueOverview() {
  const { data: queues, isLoading, isError, error, refetch, isFetching } = useQueueAnalytics();

  const handleRefresh = () => {
    refetch();
  };

  const hasQueues = Array.isArray(queues) && queues.length > 0;

  return (
    <DashboardSection
      title="Live Queue Overview"
      icon={<Database size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={!isLoading && !isError && !hasQueues}
      error={error as Error}
      onRefresh={handleRefresh}
      isRefreshing={isFetching}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {!isLoading && !isError && !hasQueues && (
          <Alert severity="info" sx={{ mt: 1 }}>
            Queue depth unavailable — no authoritative queue-depth API is exposed or RabbitMQ management plugin is disabled.
          </Alert>
        )}

        {hasQueues && queues.map((q: any) => {
          // Identify bottlenecks based on deep queues.
          const isBottleneck = q.messages_ready > 100; // Native warning threshold

          return (
            <Box 
              key={q.name}
              sx={{ 
                p: 2, 
                border: '1px solid var(--border-color)', 
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                bgcolor: isBottleneck ? 'warning.lighter' : 'background.paper',
                transition: 'background-color 0.2s',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{q.name}</Typography>
                  {q.state && (
                    <Chip 
                      label={q.state} 
                      size="small" 
                      color={q.state === 'running' ? 'success' : 'default'} 
                      sx={{ height: 20, fontSize: '0.7rem' }} 
                    />
                  )}
                  {isBottleneck && (
                    <Tooltip title="Bottleneck Indicator: Queue has a high number of waiting messages.">
                      <AlertTriangle size={16} color="var(--mui-palette-warning-main)" />
                    </Tooltip>
                  )}
                </Box>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">Waiting</Typography>
                  <Typography variant="h6" color={isBottleneck ? 'warning.main' : 'text.primary'}>
                    {q.messages_ready !== undefined ? q.messages_ready : 'Unavailable'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Processing</Typography>
                  <Typography variant="h6">
                    {q.messages_unacknowledged !== undefined ? q.messages_unacknowledged : 'Unavailable'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Total</Typography>
                  <Typography variant="h6">{q.messages !== undefined ? q.messages : 'Unavailable'}</Typography>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </DashboardSection>
  );
}
