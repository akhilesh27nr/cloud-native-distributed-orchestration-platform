import React from 'react';
import { Box, Typography, Alert, Chip } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../hooks/useAppStore';
import { DashboardKPIsRow } from '../components/dashboard/DashboardKPIsRow';
import { DashboardUserContext } from '../components/dashboard/DashboardUserContext';
import { DashboardCustomerActivityPanel } from '../components/dashboard/DashboardCustomerActivityPanel';
import { DashboardOrderActivityFeed } from '../components/dashboard/DashboardOrderActivityFeed';
import { DashboardOrderStatusDistribution } from '../components/dashboard/DashboardOrderStatusDistribution';
import { DashboardRecentOrders } from '../components/dashboard/DashboardRecentOrders';

// Summaries
import { DashboardInfraSummary } from '../components/dashboard/DashboardInfraSummary';
import { DashboardSecuritySummary } from '../components/dashboard/DashboardSecuritySummary';

// Overview & Failures
import { DashboardOperationsOverview } from '../components/dashboard/DashboardOperationsOverview';
import { DashboardFailurePanel } from '../components/dashboard/DashboardFailurePanel';
import { DashboardQueueOverview } from '../components/dashboard/DashboardQueueOverview';
import { DashboardWorkerCapacity } from '../components/dashboard/DashboardWorkerCapacity';
import { DashboardSlaViolations } from '../components/dashboard/DashboardSlaViolations';

// Lists & Feed
import { DashboardWorkflows } from '../components/dashboard/DashboardWorkflows';
import { DashboardTasks } from '../components/dashboard/DashboardTasks';
import { DashboardWorkers } from '../components/dashboard/DashboardWorkers';
import { DashboardActivityFeed } from '../components/dashboard/DashboardActivityFeed';

// Search
import { DashboardGlobalSearch } from '../components/dashboard/DashboardGlobalSearch';

export function DashboardPage() {
  const { namespaceId } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = searchParams.get('status') || '';

  const handleFilterClick = (status: string) => {
    setSearchParams(prev => {
      if (prev.get('status') === status) {
        prev.delete('status'); // toggle off
      } else {
        prev.set('status', status);
      }
      return prev;
    });
  };

  if (!namespaceId) {
    return <Alert severity="warning">No namespace selected.</Alert>;
  }

  const filters = ['RUNNING', 'FAILED', 'QUEUED', 'SUCCEEDED'];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: 6 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Operations Dashboard</Typography>
        <DashboardGlobalSearch />
      </Box>

      {/* Quick Filters */}
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 1, fontWeight: 500 }}>
          Quick Filters:
        </Typography>
        {filters.map(f => (
          <Chip 
            key={f}
            label={f}
            onClick={() => handleFilterClick(f)}
            color={statusFilter === f ? 'primary' : 'default'}
            variant={statusFilter === f ? 'filled' : 'outlined'}
            sx={{ fontWeight: 500 }}
          />
        ))}
        {statusFilter && (
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            (Filters apply to Workflows, Tasks, and Workers below)
          </Typography>
        )}
      </Box>

      <DashboardUserContext />
      <DashboardKPIsRow />

      {/* Overview and Failures Layer */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <DashboardOperationsOverview />
        <DashboardOrderStatusDistribution />
      </Box>

      {/* Capacity, Failures & Queue Layer */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <DashboardWorkerCapacity />
        <DashboardFailurePanel />
      </Box>

      <DashboardQueueOverview />

      {/* SLA Violations */}
      <DashboardSlaViolations />

      {/* Main Lists and Activity Layer */}
      <Box sx={{ 
        display: 'grid', 
        gridTemplateColumns: { xs: '1fr', lg: 'repeat(3, 1fr)' }, 
        gap: 3 
      }}>
        
        {/* Left Column - Workflows, Tasks, Orders */}
        <Box sx={{ gridColumn: { lg: 'span 2' }, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <DashboardRecentOrders />
          <DashboardWorkflows statusFilter={statusFilter} />
          <DashboardTasks statusFilter={statusFilter} />
        </Box>

        {/* Right Column - Feed, Workers, Infra, Security */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <DashboardOrderActivityFeed />
          <DashboardCustomerActivityPanel />
          <DashboardActivityFeed />
          <DashboardWorkers statusFilter={statusFilter} />
          <DashboardInfraSummary />
          <DashboardSecuritySummary />
        </Box>

      </Box>
    </Box>
  );
}

export default DashboardPage;
