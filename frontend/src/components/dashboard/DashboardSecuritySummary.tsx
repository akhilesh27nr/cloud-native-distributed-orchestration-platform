import React, { useState } from 'react';
import { Box, Chip, Typography, CircularProgress } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { ShieldAlert } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';
import { useAuditEvents } from '../../api/hooks/useSecurity';
import { safeFormatDistanceToNow } from '../../utils/formatters';

export function DashboardSecuritySummary() {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch only the latest 5 audit events
  const { data, isLoading, isError } = useAuditEvents({}, 5);
  
  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Refresh only the security queries
    await queryClient.invalidateQueries({ queryKey: ['audit-events'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const getOutcomeColor = (outcome: string) => {
    const s = String(outcome).toUpperCase();
    if (s.includes('SUCCESS') || s.includes('ALLOW')) return 'success';
    if (s.includes('DENY') || s.includes('FAIL') || s.includes('REJECT')) return 'error';
    return 'default';
  };

  return (
    <DashboardSection
      title="Live Security Summary"
      icon={<ShieldAlert size={20} />}
      isLoading={isLoading}
      isError={isError}
      isEmpty={!data?.items || data.items.length === 0}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
        {data?.items?.map((event: any) => (
          <Box key={event.id} sx={{ p: 1.5, borderBottom: '1px solid var(--border-color)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {event.action}
              </Typography>
              <Chip label={event.outcome} size="small" color={getOutcomeColor(event.outcome)} />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                Actor: {event.actorSubject}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {event.createdAt ? safeFormatDistanceToNow(event.createdAt, '') : ''}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </DashboardSection>
  );
}
