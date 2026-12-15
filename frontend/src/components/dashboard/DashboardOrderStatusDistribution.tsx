import React from 'react';
import { Box, Typography, CircularProgress, Tooltip } from '@mui/material';
import { DashboardSection } from './DashboardSection';
import { PieChart, Info } from 'lucide-react';
import { useAllOrders } from '../../api/hooks/useCommerce';

export function DashboardOrderStatusDistribution() {
  // Query only size=1 to get the totalItems for each critical status
  const { data: createdData, isLoading: load1 } = useAllOrders({ status: 'ORDER_CREATED', size: 1 });
  const { data: processingData, isLoading: load2 } = useAllOrders({ status: 'PROCESSING', size: 1 });
  const { data: deliveredData, isLoading: load3 } = useAllOrders({ status: 'DELIVERED', size: 1 });
  const { data: failedData, isLoading: load4 } = useAllOrders({ status: 'FAILED', size: 1 });

  const isLoading = load1 || load2 || load3 || load4;

  const distribution = [
    { label: 'Created', count: createdData?.totalItems || 0, color: 'var(--primary-color)' },
    { label: 'Processing', count: processingData?.totalItems || 0, color: 'var(--warning-color)' },
    { label: 'Delivered', count: deliveredData?.totalItems || 0, color: 'var(--success-color)' },
    { label: 'Failed', count: failedData?.totalItems || 0, color: 'var(--error-color)' },
  ];

  return (
    <DashboardSection
      title="Order Status Distribution"
      icon={<PieChart size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
      action={
        <Tooltip title="Percentage distributions are unavailable because the current order API exposes paginated records but no total aggregation endpoint.">
          <Info size={16} color="var(--text-secondary)" />
        </Tooltip>
      }
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', p: 2 }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%', py: 2 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          distribution.map((item) => (
            <Box key={item.label} sx={{ flex: 1, minWidth: 100, p: 2, bgcolor: 'background.default', borderRadius: 1, border: '1px solid var(--border-color)', textAlign: 'center' }}>
              <Typography variant="h4" sx={{ color: item.color, fontWeight: 700, mb: 0.5 }}>
                {item.count}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {item.label}
              </Typography>
            </Box>
          ))
        )}
      </Box>
    </DashboardSection>
  );
}
