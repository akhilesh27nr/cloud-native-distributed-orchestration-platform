export * from './DashboardPage';
export * from './LiveActivityPage';
export * from './InfrastructurePage';

// Executions
export * from './WorkflowExecutionsPage';
export * from './WorkflowExecutionDetailsPage';
export * from './TaskExecutionsPage';
export * from './TaskExecutionDetailsPage';

// Infrastructure
export * from './WorkersPage';

// Commerce & Security
export * from './commerce';
export * from './security';
export * from './security/CybersecurityPanel';
export * from './security/OperationsCommandCenter';

// Admin
export * from './NamespacesPage';

export function NotFoundPage() {
  return <div style={{ padding: '20px', color: 'red' }}>404 Not Found</div>;
}
