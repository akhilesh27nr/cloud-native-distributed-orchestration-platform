import React, { useState } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { ShoppingCart } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '../ui/RefreshButton';

export function DashboardOrderSummary() {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Per requirements, if the backend does not expose a reliable pending-operation/status aggregation metric,
  // we must show an unavailable state rather than inventing/fabricating data or counting frontend items.
  const isUnavailable = true;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Even if unavailable, this is the pattern for section refresh
    await queryClient.invalidateQueries({ queryKey: ['active-orders'] });
    setTimeout(() => setIsRefreshing(false), 300);
  };

  return (
    <DashboardSection
      title="Live Orders Summary"
      icon={<ShoppingCart size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
      action={<RefreshButton isRefetching={isRefreshing} onRefresh={handleRefresh} />}
    >
      {isUnavailable ? (
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: 150 }}>
          <Typography color="text.secondary">
            Unavailable: Backend aggregation contract missing
          </Typography>
        </Box>
      ) : (
        <Box>
           {/* Fallback space for when the backend implements it */}
        </Box>
      )}
    </DashboardSection>
  );
}
