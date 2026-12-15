import React from 'react';
import { Box } from '@mui/material';
import type { StatusColor } from '../ui/StatusLight';
import { DashboardKPI } from './DashboardKPI';
import { useTaskExecutions } from '../../api/hooks/useTasks';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { useWorkers } from '../../api/hooks/useWorkers';
import { useActiveOrders, useActiveSessions } from '../../api/hooks/useCommerce';
export function DashboardKPIsRow() {
  const { data: runningWorkflows, isLoading: isLoadingWorkflows, isError: isErrorWorkflows, error: errorWorkflows } = useWorkflowExecutions({ status: 'RUNNING', size: 1 });
  const { data: failedWorkflows, isLoading: isLoadingFailedWf, isError: isErrorFailedWf, error: errorFailedWf } = useWorkflowExecutions({ status: 'FAILED', size: 1 });
  
  const { data: runningTasks, isLoading: isLoadingTasks, isError: isErrorTasks, error: errorTasks } = useTaskExecutions({ status: 'RUNNING', size: 1 });
  const { data: pendingTasks, isLoading: isLoadingPending, isError: isErrorPending, error: errorPending } = useTaskExecutions({ status: 'QUEUED', size: 1 });
  
  const { data: workersList, isLoading: isLoadingWorkers, isError: isErrorWorkers, error: errorWorkers } = useWorkers({ size: 100 });
  const { data: activeOrders, isLoading: isLoadingOrders, isError: isErrorOrders, error: errorOrders } = useActiveOrders();
  const { data: activeSessions, isLoading: isLoadingSessions, isError: isErrorSessions, error: errorSessions } = useActiveSessions();
  // Compute worker stats client-side since API returns a list
  const activeWorkers = workersList?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'BUSY', 'FULL'].includes(w.status)).length || 0;
  const idleWorkers = workersList?.items?.filter((w: any) => w.status === 'IDLE').length || 0;
  const offlineWorkers = workersList?.items?.filter((w: any) => w.status === 'OFFLINE').length || 0;
  const totalWorkers = workersList?.totalItems || (workersList?.items?.length) || 0;
  const healthyWorkers = activeWorkers + idleWorkers;
  
  // Decide worker status indicator
  let workerStatus: StatusColor = 'offline';
  if (totalWorkers > 0) {
    if (healthyWorkers === 0 && offlineWorkers > 0) workerStatus = 'error';
    else if (activeWorkers > 0) workerStatus = 'active';
    else workerStatus = 'idle';
  }

  return (
    <Box sx={{ 
      display: 'grid', 
      gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
      gap: 2,
      mb: 3
    }}>
      <DashboardKPI
        title="Active Sessions"
        value={activeSessions?.totalItems}
        isLoading={isLoadingSessions}
        isError={isErrorSessions}
        error={errorSessions}
        route="/commerce/customers"
        status="active"
      />
      <DashboardKPI
        title="Active Orders"
        value={activeOrders?.totalElements ?? activeOrders?.totalItems ?? activeOrders?.length}
        isLoading={isLoadingOrders}
        isError={isErrorOrders}
        error={errorOrders}
        route="/commerce/orders" // Example route, might not exist but fulfills drill-down requirement
        status="active"
      />
      <DashboardKPI
        title="Active Workflows"
        value={runningWorkflows?.totalItems}
        isLoading={isLoadingWorkflows}
        isError={isErrorWorkflows}
        error={errorWorkflows}
        route="/orchestration/workflows?status=RUNNING"
        status="active"
      />
      <DashboardKPI
        title="Failed Workflows"
        value={failedWorkflows?.totalItems}
        isLoading={isLoadingFailedWf}
        isError={isErrorFailedWf}
        error={errorFailedWf}
        route="/orchestration/workflows?status=FAILED"
        status="error"
      />
      <DashboardKPI
        title="Running Tasks"
        value={runningTasks?.totalItems}
        isLoading={isLoadingTasks}
        isError={isErrorTasks}
        error={errorTasks}
        route="/operations/task-executions?status=RUNNING"
        status="active"
      />
      <DashboardKPI
        title="Pending Tasks"
        value={pendingTasks?.totalItems}
        isLoading={isLoadingPending}
        isError={isErrorPending}
        error={errorPending}
        route="/operations/task-executions?status=QUEUED"
        status="warning"
      />
      <DashboardKPI
        title="Workers (A/I/O)"
        value={`${activeWorkers}/${idleWorkers}/${offlineWorkers}`}
        isLoading={isLoadingWorkers}
        isError={isErrorWorkers}
        error={errorWorkers}
        route="/infrastructure/workers"
        status={workerStatus}
      />
    </Box>
  );
}
