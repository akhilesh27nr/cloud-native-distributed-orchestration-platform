import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '../layout/AppLayout';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { LoadingState } from '../../components/ui/LoadingState';
import { RouteErrorBoundary } from '../../components/layout/RouteErrorBoundary';
import DashboardPage from '../../pages/DashboardPage';


































// Security












































// Enterprise Intelligence








// Observability












// Lazy loaded routes
const Customer360Page = React.lazy(() => import('../../pages/commerce/Customer360Page').then(module => ({ default: module.Customer360Page })));
const CustomerActivityMonitorPage = React.lazy(() => import('../../pages/commerce/CustomerActivityMonitorPage').then(module => ({ default: module.CustomerActivityMonitorPage })));
const CartOperationsPage = React.lazy(() => import('../../pages/commerce/CartOperationsPage').then(module => ({ default: module.CartOperationsPage })));
const OrderOperationsPage = React.lazy(() => import('../../pages/commerce/OrderOperationsPage').then(module => ({ default: module.OrderOperationsPage })));
const PaymentOperationsPage = React.lazy(() => import('../../pages/commerce/PaymentOperationsPage').then(module => ({ default: module.PaymentOperationsPage })));
const InventoryOperationsPage = React.lazy(() => import('../../pages/commerce/InventoryOperationsPage').then(module => ({ default: module.InventoryOperationsPage })));
const DeliveryOperationsPage = React.lazy(() => import('../../pages/commerce/DeliveryOperationsPage').then(module => ({ default: module.DeliveryOperationsPage })));
const OrderInvestigationPage = React.lazy(() => import('../../pages/commerce/OrderInvestigationPage').then(module => ({ default: module.OrderInvestigationPage })));
const LiveActivityPage = React.lazy(() => import('../../pages/LiveActivityPage').then(module => ({ default: module.LiveActivityPage })));
const WorkflowExecutionsPage = React.lazy(() => import('../../pages/WorkflowExecutionsPage').then(module => ({ default: module.WorkflowExecutionsPage })));
const WorkflowExecutionDetailsPage = React.lazy(() => import('../../pages/WorkflowExecutionDetailsPage').then(module => ({ default: module.WorkflowExecutionDetailsPage })));
const TaskExecutionsPage = React.lazy(() => import('../../pages/TaskExecutionsPage').then(module => ({ default: module.TaskExecutionsPage })));
const TaskExecutionDetailsPage = React.lazy(() => import('../../pages/TaskExecutionDetailsPage').then(module => ({ default: module.TaskExecutionDetailsPage })));
const WorkersPage = React.lazy(() => import('../../pages/WorkersPage').then(module => ({ default: module.WorkersPage })));
const InfrastructurePage = React.lazy(() => import('../../pages/InfrastructurePage').then(module => ({ default: module.InfrastructurePage })));
const NotFoundPage = React.lazy(() => import('../../pages/index').then(module => ({ default: module.NotFoundPage })));
const LiveCustomersPage = React.lazy(() => import('../../pages/commerce/LiveCustomersPage').then(module => ({ default: module.LiveCustomersPage })));
const CustomerSessionPage = React.lazy(() => import('../../pages/commerce/CustomerSessionPage').then(module => ({ default: module.CustomerSessionPage })));
const OrdersOperationsPage = React.lazy(() => import('../../pages/commerce/OrdersOperationsPage').then(module => ({ default: module.OrdersOperationsPage })));
const OrderDetailsOpPage = React.lazy(() => import('../../pages/commerce/OrderDetailsOpPage').then(module => ({ default: module.OrderDetailsOpPage })));
const CybersecurityPanel = React.lazy(() => import('../../pages/security/CybersecurityPanel').then(module => ({ default: module.CybersecurityPanel })));
const PackagingOperationsPage = React.lazy(() => import('../../pages/commerce/PackagingOperationsPage').then(module => ({ default: module.PackagingOperationsPage })));
const PackageDetailsPage = React.lazy(() => import('../../pages/commerce/PackageDetailsPage').then(module => ({ default: module.PackageDetailsPage })));
const DeliveryTrackingPage = React.lazy(() => import('../../pages/commerce/DeliveryTrackingPage').then(module => ({ default: module.DeliveryTrackingPage })));
const DeliveryDetailsPage = React.lazy(() => import('../../pages/commerce/DeliveryDetailsPage').then(module => ({ default: module.DeliveryDetailsPage })));
const CommandCenterPage = React.lazy(() => import('../../pages/commerce/CommandCenterPage').then(module => ({ default: module.CommandCenterPage })));
const LiveShoppingCartsPage = React.lazy(() => import('../../pages/commerce/LiveShoppingCartsPage').then(module => ({ default: module.LiveShoppingCartsPage })));
const CheckoutOperationsPage = React.lazy(() => import('../../pages/commerce/CheckoutOperationsPage').then(module => ({ default: module.CheckoutOperationsPage })));
const OrderLifecyclePage = React.lazy(() => import('../../pages/commerce/OrderLifecyclePage').then(module => ({ default: module.OrderLifecyclePage })));
const DispatchOperationsPage = React.lazy(() => import('../../pages/commerce/DispatchOperationsPage').then(module => ({ default: module.DispatchOperationsPage })));
const DispatchDetailsPage = React.lazy(() => import('../../pages/commerce/DispatchDetailsPage').then(module => ({ default: module.DispatchDetailsPage })));
const FleetOperationsPage = React.lazy(() => import('../../pages/commerce/FleetOperationsPage').then(module => ({ default: module.FleetOperationsPage })));

const AiInsightsPage = React.lazy(() => import('../../pages/analytics/AiInsightsPage').then(module => ({ default: module.AiInsightsPage })));
const InfrastructureHealthPage = React.lazy(() => import('../../pages/analytics/InfrastructureHealthPage').then(module => ({ default: module.InfrastructureHealthPage })));
const QueueAnalyticsPage = React.lazy(() => import('../../pages/analytics/QueueAnalyticsPage').then(module => ({ default: module.QueueAnalyticsPage })));
const WorkflowAnalyticsPage = React.lazy(() => import('../../pages/analytics/WorkflowAnalyticsPage').then(module => ({ default: module.WorkflowAnalyticsPage })));
const WorkerAnalyticsPage = React.lazy(() => import('../../pages/analytics/WorkerAnalyticsPage').then(module => ({ default: module.WorkerAnalyticsPage })));
const CustomerAnalyticsPage = React.lazy(() => import('../../pages/analytics/CustomerAnalyticsPage').then(module => ({ default: module.CustomerAnalyticsPage })));
const AlertCenterPage = React.lazy(() => import('../../pages/analytics/AlertCenterPage').then(module => ({ default: module.AlertCenterPage })));
const HistoricalAnalyticsPage = React.lazy(() => import('../../pages/analytics/HistoricalAnalyticsPage').then(module => ({ default: module.HistoricalAnalyticsPage })));
const BusinessIntelligenceDashboardPage = React.lazy(() => import('../../pages/analytics/BusinessIntelligenceDashboardPage').then(module => ({ default: module.BusinessIntelligenceDashboardPage })));
const PredictiveOperationsDashboard = React.lazy(() => import('../../pages/operations/PredictiveOperationsDashboard').then(module => ({ default: module.PredictiveOperationsDashboard })));
const OperatorActionCenterPage = React.lazy(() => import('../../pages/operations/OperatorActionCenterPage').then(module => ({ default: module.OperatorActionCenterPage })));
const NotificationCenterPage = React.lazy(() => import('../../pages/operations/NotificationCenterPage').then(module => ({ default: module.NotificationCenterPage })));
const IntegrationCenterPage = React.lazy(() => import('../../pages/operations/IntegrationCenterPage').then(module => ({ default: module.IntegrationCenterPage })));
const AuditCenterPage = React.lazy(() => import('../../pages/security/AuditCenterPage').then(module => ({ default: module.AuditCenterPage })));
const GovernanceCenterPage = React.lazy(() => import('../../pages/security/GovernanceCenterPage').then(module => ({ default: module.GovernanceCenterPage })));
const SecurityMonitoringPage = React.lazy(() => import('../../pages/security/SecurityMonitoringPage').then(module => ({ default: module.SecurityMonitoringPage })));
const ProductionReadinessDashboard = React.lazy(() => import('../../pages/infrastructure/ProductionReadinessDashboard').then(module => ({ default: module.ProductionReadinessDashboard })));
const ApiMonitoringPage = React.lazy(() => import('../../pages/operations/ApiMonitoringPage'));
const DatabaseMonitoringPage = React.lazy(() => import('../../pages/operations/DatabaseMonitoringPage').then(module => ({ default: module.DatabaseMonitoringPage })));
const SystemTracePage = React.lazy(() => import('../../pages/operations/SystemTracePage').then(module => ({ default: module.SystemTracePage })));
const ConfigurationPage = React.lazy(() => import('../../pages/operations/ConfigurationPage').then(module => ({ default: module.ConfigurationPage })));
const BackupRecoveryPage = React.lazy(() => import('../../pages/operations/BackupRecoveryPage').then(module => ({ default: module.BackupRecoveryPage })));
const ProductionReadinessPage = React.lazy(() => import('../../pages/operations/ProductionReadinessPage').then(module => ({ default: module.ProductionReadinessPage })));
const DlqManagementPage = React.lazy(() => import('../../pages/resilience/DlqManagementPage').then(module => ({ default: module.DlqManagementPage })));
const OutboxManagementPage = React.lazy(() => import('../../pages/resilience/OutboxManagementPage').then(module => ({ default: module.OutboxManagementPage })));
const ConsistencyVerificationPage = React.lazy(() => import('../../pages/resilience/ConsistencyVerificationPage').then(module => ({ default: module.ConsistencyVerificationPage })));
const TenantManagementPage = React.lazy(() => import('../../pages/operations/TenantManagementPage').then(module => ({ default: module.TenantManagementPage })));
const NamespaceAdminPage = React.lazy(() => import('../../pages/operations/NamespaceAdminPage').then(module => ({ default: module.NamespaceAdminPage })));
const WorkflowDefinitionsPage = React.lazy(() => import('../../pages/operations/WorkflowDefinitionsPage').then(module => ({ default: module.WorkflowDefinitionsPage })));
const TaskDefinitionAdminPage = React.lazy(() => import('../../pages/operations/TaskDefinitionAdminPage').then(module => ({ default: module.TaskDefinitionAdminPage })));
const ExecutiveDashboardPage = React.lazy(() => import('../../pages/commerce/ExecutiveDashboardPage').then(module => ({ default: module.ExecutiveDashboardPage })));
const AdvancedSearchPage = React.lazy(() => import('../../pages/operations/AdvancedSearchPage').then(module => ({ default: module.AdvancedSearchPage })));
const EnterpriseInvestigationWorkspace = React.lazy(() => import('../../pages/operations/EnterpriseInvestigationWorkspace').then(module => ({ default: module.EnterpriseInvestigationWorkspace })));
const SecurityAccessReviewPage = React.lazy(() => import('../../pages/security/SecurityAccessReviewPage').then(module => ({ default: module.SecurityAccessReviewPage })));
const DataIntegrityPage = React.lazy(() => import('../../pages/operations/DataIntegrityPage').then(module => ({ default: module.DataIntegrityPage })));
const SlaMonitoringDashboard = React.lazy(() => import('../../pages/operations/SlaMonitoringDashboard').then(module => ({ default: module.SlaMonitoringDashboard })));
const CapacityPlanningPage = React.lazy(() => import('../../pages/operations/CapacityPlanningPage').then(module => ({ default: module.CapacityPlanningPage })));
const PlatformAdminPage = React.lazy(() => import('../../pages/operations/PlatformAdminPage').then(module => ({ default: module.PlatformAdminPage })));
const DisasterRecoveryPage = React.lazy(() => import('../../pages/operations/DisasterRecoveryPage').then(module => ({ default: module.DisasterRecoveryPage })));
const HighAvailabilityPage = React.lazy(() => import('../../pages/operations/HighAvailabilityPage').then(module => ({ default: module.HighAvailabilityPage })));
const DeploymentManagementPage = React.lazy(() => import('../../pages/operations/DeploymentManagementPage').then(module => ({ default: module.DeploymentManagementPage })));
const FeatureFlagsPage = React.lazy(() => import('../../pages/operations/FeatureFlagsPage').then(module => ({ default: module.FeatureFlagsPage })));
const ConfigVersioningPage = React.lazy(() => import('../../pages/operations/ConfigVersioningPage').then(module => ({ default: module.ConfigVersioningPage })));
const PlatformUsagePage = React.lazy(() => import('../../pages/operations/PlatformUsagePage').then(module => ({ default: module.PlatformUsagePage })));
const OperationalReportsPage = React.lazy(() => import('../../pages/operations/OperationalReportsPage').then(module => ({ default: module.OperationalReportsPage })));
const DataRetentionPage = React.lazy(() => import('../../pages/operations/DataRetentionPage').then(module => ({ default: module.DataRetentionPage })));
const PlatformDiagnosticsPage = React.lazy(() => import('../../pages/operations/PlatformDiagnosticsPage').then(module => ({ default: module.PlatformDiagnosticsPage })));
const HealthScorePage = React.lazy(() => import('../../pages/operations/HealthScorePage').then(module => ({ default: module.HealthScorePage })));
const AutoScalingPage = React.lazy(() => import('../../pages/operations/AutoScalingPage').then(module => ({ default: module.AutoScalingPage })));
const MultiRegionPage = React.lazy(() => import('../../pages/operations/MultiRegionPage').then(module => ({ default: module.MultiRegionPage })));
const CellArchitecturePage = React.lazy(() => import('../../pages/operations/CellArchitecturePage').then(module => ({ default: module.CellArchitecturePage })));
const LoadBalancingPage = React.lazy(() => import('../../pages/operations/LoadBalancingPage').then(module => ({ default: module.LoadBalancingPage })));
const CostDashboardPage = React.lazy(() => import('../../pages/operations/CostDashboardPage').then(module => ({ default: module.CostDashboardPage })));
const ResourceQuotasPage = React.lazy(() => import('../../pages/operations/ResourceQuotasPage').then(module => ({ default: module.ResourceQuotasPage })));
const WorkflowTemplatesPage = React.lazy(() => import('../../pages/operations/WorkflowTemplatesPage').then(module => ({ default: module.WorkflowTemplatesPage })));
const EnvironmentManagementPage = React.lazy(() => import('../../pages/operations/EnvironmentManagementPage').then(module => ({ default: module.EnvironmentManagementPage })));
const QueueOperationsPage = React.lazy(() => import('../../pages/operations/QueueOperationsPage').then(module => ({ default: module.QueueOperationsPage })));
const SchedulesPage = React.lazy(() => import('../../pages/operations/SchedulesPage').then(module => ({ default: module.SchedulesPage })));
const WorkflowSlaAnalysisPage = React.lazy(() => import('../../pages/operations/WorkflowSlaAnalysisPage').then(module => ({ default: module.WorkflowSlaAnalysisPage })));
const LiveCommandCenterPage = React.lazy(() => import('../../pages/operations/LiveCommandCenterPage').then(module => ({ default: module.LiveCommandCenterPage })));
const UpgradeCenterPage = React.lazy(() => import('../../pages/operations/UpgradeCenterPage').then(module => ({ default: module.UpgradeCenterPage })));
const DashboardCustomizationPage = React.lazy(() => import('../../pages/operations/DashboardCustomizationPage').then(module => ({ default: module.DashboardCustomizationPage })));
const WorkflowReplayPage = React.lazy(() => import('../../pages/operations/WorkflowReplayPage').then(module => ({ default: module.WorkflowReplayPage })));
const WorkflowComparisonPage = React.lazy(() => import('../../pages/operations/WorkflowComparisonPage').then(module => ({ default: module.WorkflowComparisonPage })));
const DataLineagePage = React.lazy(() => import('../../pages/operations/DataLineagePage').then(module => ({ default: module.DataLineagePage })));
const ComplianceDashboardPage = React.lazy(() => import('../../pages/security/ComplianceDashboardPage').then(module => ({ default: module.ComplianceDashboardPage })));
const SecretsMonitoringPage = React.lazy(() => import('../../pages/security/SecretsMonitoringPage').then(module => ({ default: module.SecretsMonitoringPage })));
const DependencyMonitoringPage = React.lazy(() => import('../../pages/operations/DependencyMonitoringPage').then(module => ({ default: module.DependencyMonitoringPage })));
const ApiContractPage = React.lazy(() => import('../../pages/operations/ApiContractPage').then(module => ({ default: module.ApiContractPage })));
const PlatformReadinessPage = React.lazy(() => import('../../pages/operations/PlatformReadinessPage').then(module => ({ default: module.PlatformReadinessPage })));
const NotificationOperationsDashboard = React.lazy(() => import('../../pages/operations/NotificationOperationsDashboard').then(module => ({ default: module.NotificationOperationsDashboard })));
const DistributedTracingPage = React.lazy(() => import('../../pages/DistributedTracingPage'));
const BusinessProcessMonitorPage = React.lazy(() => import('../../pages/BusinessProcessMonitorPage'));
const RuleEnginePage = React.lazy(() => import('../../pages/RuleEnginePage'));
const WorkflowVariablesPage = React.lazy(() => import('../../pages/WorkflowVariablesPage'));
const WorkflowCheckpointsPage = React.lazy(() => import('../../pages/WorkflowCheckpointsPage'));
const AutomationCenterPage = React.lazy(() => import('../../pages/AutomationCenterPage'));
const PlatformValidationPage = React.lazy(() => import('../../pages/PlatformValidationPage'));
const IncidentCenterPage = React.lazy(() => import('../../pages/observability/IncidentCenterPage').then(module => ({ default: module.IncidentCenterPage })));
const IncidentDetailsPage = React.lazy(() => import('../../pages/observability/IncidentDetailsPage').then(module => ({ default: module.IncidentDetailsPage })));
const RootCauseAnalysisPage = React.lazy(() => import('../../pages/observability/RootCauseAnalysisPage').then(module => ({ default: module.RootCauseAnalysisPage })));
const DependencyMapPage = React.lazy(() => import('../../pages/observability/DependencyMapPage').then(module => ({ default: module.DependencyMapPage })));
const LogExplorerPage = React.lazy(() => import('../../pages/observability/LogExplorerPage').then(module => ({ default: module.LogExplorerPage })));
const AlertRulesPage = React.lazy(() => import('../../pages/observability/AlertRulesPage').then(module => ({ default: module.AlertRulesPage })));
const EscalationManagementPage = React.lazy(() => import('../../pages/observability/EscalationManagementPage').then(module => ({ default: module.EscalationManagementPage })));
const PlatformActivityFeedPage = React.lazy(() => import('../../pages/observability/PlatformActivityFeedPage').then(module => ({ default: module.PlatformActivityFeedPage })));
const InvestigationWorkspacePage = React.lazy(() => import('../../pages/observability/InvestigationWorkspacePage').then(module => ({ default: module.InvestigationWorkspacePage })));
const ProductionWallboardPage = React.lazy(() => import('../../pages/observability/ProductionWallboardPage').then(module => ({ default: module.ProductionWallboardPage })));
const ObservabilityDashboardPage = React.lazy(() => import('../../pages/operations/ObservabilityDashboardPage').then(module => ({ default: module.ObservabilityDashboardPage })));
const WorkerFleetPage = React.lazy(() => import('../../pages/operations/WorkerFleetPage').then(module => ({ default: module.WorkerFleetPage })));
const FailureIntelligenceDashboard = React.lazy(() => import('../../pages/observability/FailureIntelligenceDashboard').then(module => ({ default: module.FailureIntelligenceDashboard })));
const SecurityInvestigationWorkspace = React.lazy(() => import('../../pages/security/SecurityInvestigationWorkspace').then(module => ({ default: module.SecurityInvestigationWorkspace })));

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
        <Suspense fallback={<LoadingState variant="spinner" message="Loading page..." />}>
          <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/live-activity" element={<LiveActivityPage />} />
          
          <Route path="/customers/live" element={<LiveCustomersPage />} />
          <Route path="/commerce/customers" element={<LiveCustomersPage />} />
          <Route path="/customers/analytics" element={<CustomerAnalyticsPage />} />
          <Route path="/customers/sessions/:id" element={<CustomerSessionPage />} />
          <Route path="/commerce/customers/:id" element={<CustomerSessionPage />} />
          <Route path="/commerce/customers-360" element={<Customer360Page />} />
          <Route path="/commerce/customer-activity" element={<CustomerActivityMonitorPage />} />
          <Route path="/commerce/carts" element={<CartOperationsPage />} />
          
          <Route path="/commerce/orders" element={<OrderOperationsPage />} />
          <Route path="/commerce/orders/:id" element={<OrderDetailsOpPage />} />
          <Route path="/commerce/payments" element={<PaymentOperationsPage />} />
          <Route path="/commerce/inventory" element={<InventoryOperationsPage />} />
          <Route path="/commerce/packaging" element={<PackagingOperationsPage />} />
          <Route path="/commerce/deliveries" element={<DeliveryOperationsPage />} />
          <Route path="/commerce/investigation" element={<OrderInvestigationPage />} />
          <Route path="/orders" element={<OrdersOperationsPage />} />
          <Route path="/orders/:id" element={<OrderDetailsOpPage />} />
          <Route path="/orders/checkout" element={<CheckoutOperationsPage />} />
          <Route path="/orders/lifecycle" element={<OrderLifecyclePage />} />
          
          <Route path="/packaging" element={<PackagingOperationsPage />} />
          <Route path="/packaging/:id" element={<PackageDetailsPage />} />
          <Route path="/commerce/packages/:id" element={<PackageDetailsPage />} />
          
          <Route path="/deliveries" element={<DeliveryTrackingPage />} />
          <Route path="/deliveries/:id" element={<DeliveryDetailsPage />} />
          <Route path="/commerce/dispatch" element={<DispatchOperationsPage />} />
          <Route path="/commerce/dispatch/:id" element={<DispatchDetailsPage />} />
          <Route path="/commerce/fleet" element={<FleetOperationsPage />} />

          <Route path="/security" element={<CybersecurityPanel />} />
          <Route path="/api-contracts" element={<ApiContractPage />} />
          <Route path="/readiness" element={<PlatformReadinessPage />} />
          <Route path="/executive-dashboard" element={<ExecutiveDashboardPage />} />

          <Route path="/tracing" element={<DistributedTracingPage />} />
          <Route path="/bpm" element={<BusinessProcessMonitorPage />} />
          <Route path="/rules" element={<RuleEnginePage />} />
          <Route path="/variables" element={<WorkflowVariablesPage />} />
          <Route path="/checkpoints" element={<WorkflowCheckpointsPage />} />
          <Route path="/automation" element={<AutomationCenterPage />} />
          <Route path="/validation-engine" element={<PlatformValidationPage />} />

          <Route path="/security/alerts" element={<AlertCenterPage />} />
          <Route path="/security/audit" element={<AuditCenterPage />} />
          <Route path="/security/governance" element={<GovernanceCenterPage />} />
          <Route path="/security/monitoring" element={<SecurityMonitoringPage />} />
          <Route path="/security/investigation" element={<SecurityInvestigationWorkspace />} />
          <Route path="/settings" element={<ConfigurationPage />} />
          
          <Route path="/operations/platform" element={<PlatformAdminPage />} />
          <Route path="/operations/tenants" element={<TenantManagementPage />} />
          <Route path="/operations/backups" element={<BackupRecoveryPage />} />
          <Route path="/operations/readiness" element={<ProductionReadinessPage />} />
          <Route path="/operations/queues" element={<QueueOperationsPage />} />
          <Route path="/operations/schedules" element={<SchedulesPage />} />
          <Route path="/operations/sla-analysis" element={<WorkflowSlaAnalysisPage />} />
          <Route path="/operations/live" element={<LiveCommandCenterPage />} />
          <Route path="/operations/insights" element={<AiInsightsPage />} />
          <Route path="/operations/predictive" element={<Navigate to="/operations/analytics" replace />} />
          <Route path="/operations/action-center" element={<OperatorActionCenterPage />} />
          <Route path="/operations/notifications" element={<NotificationCenterPage />} />
          <Route path="/operations/analytics" element={<BusinessIntelligenceDashboardPage />} />
          <Route path="/operations/api-monitoring" element={<ApiMonitoringPage />} />
          <Route path="/orchestration/workflows" element={<WorkflowExecutionsPage />} />
          <Route path="/orchestration/workflows/:id" element={<WorkflowExecutionDetailsPage />} />
          <Route path="/workflow-executions/:id" element={<WorkflowExecutionDetailsPage />} />
          <Route path="/orchestration/tasks" element={<TaskExecutionsPage />} />
          <Route path="/operations/task-executions" element={<TaskExecutionsPage />} />
          <Route path="/operations/task-executions/:id" element={<TaskExecutionDetailsPage />} />
          <Route path="/orchestration/tasks/:id" element={<TaskExecutionDetailsPage />} />
          <Route path="/task-executions/:id" element={<TaskExecutionDetailsPage />} />
          <Route path="/infrastructure" element={<InfrastructurePage />} />
          <Route path="/infrastructure/workers" element={<WorkersPage />} />
          <Route path="/operations/workers" element={<WorkersPage />} />
          <Route path="/infrastructure/readiness" element={<ProductionReadinessDashboard />} />
          <Route path="/operations/integrations" element={<Navigate to="/dashboard" replace />} />

          <Route path="/observability/incidents" element={<IncidentCenterPage />} />
          <Route path="/observability/incidents/:id" element={<IncidentDetailsPage />} />
          <Route path="/observability/incidents/:id/rca" element={<RootCauseAnalysisPage />} />
          <Route path="/observability/dependencies" element={<DependencyMapPage />} />
          <Route path="/observability/logs" element={<LogExplorerPage />} />
          <Route path="/observability/rules" element={<AlertRulesPage />} />
          <Route path="/observability/escalation" element={<EscalationManagementPage />} />
          <Route path="/observability/activity" element={<LiveActivityPage />} />
          <Route path="/observability/investigation" element={<InvestigationWorkspacePage />} />
          <Route path="/observability/wallboard" element={<ProductionWallboardPage />} />
          <Route path="/observability/dashboard" element={<ObservabilityDashboardPage />} />
          <Route path="/observability/workers" element={<WorkerFleetPage />} />
          <Route path="/observability/failure-intelligence" element={<FailureIntelligenceDashboard />} />

          <Route path="/resilience/disaster-recovery" element={<DisasterRecoveryPage />} />
          <Route path="/resilience/dlq" element={<DlqManagementPage />} />
          <Route path="/resilience/outbox" element={<OutboxManagementPage />} />
          <Route path="/resilience/high-availability" element={<HighAvailabilityPage />} />
          <Route path="/resilience/deployments" element={<DeploymentManagementPage />} />
          <Route path="/resilience/feature-flags" element={<FeatureFlagsPage />} />
          <Route path="/infrastructure/health" element={<InfrastructureHealthPage />} />
          <Route path="/infrastructure/workers/analytics" element={<WorkerAnalyticsPage />} />
          
          <Route path="/namespaces" element={<NamespaceAdminPage />} />

          {/* Scalability & DevOps Routes */}
          <Route path="/operations/auto-scaling" element={<AutoScalingPage />} />
          <Route path="/operations/multi-region" element={<MultiRegionPage />} />
          <Route path="/operations/cells" element={<CellArchitecturePage />} />
          <Route path="/operations/load-balancing" element={<LoadBalancingPage />} />
          <Route path="/operations/costs" element={<CostDashboardPage />} />
          <Route path="/operations/quotas" element={<ResourceQuotasPage />} />
          <Route path="/operations/templates" element={<WorkflowTemplatesPage />} />
          <Route path="/operations/environments" element={<EnvironmentManagementPage />} />
          <Route path="/operations/upgrades" element={<UpgradeCenterPage />} />
          <Route path="/operations/customization" element={<DashboardCustomizationPage />} />

          {/* AI, Compliance & Advanced Ops Routes */}
          <Route path="/operations/replay" element={<WorkflowReplayPage />} />
          <Route path="/operations/compare" element={<WorkflowComparisonPage />} />
          <Route path="/operations/lineage" element={<DataLineagePage />} />
          <Route path="/security/compliance" element={<ComplianceDashboardPage />} />
          <Route path="/security/secrets" element={<SecretsMonitoringPage />} />
          <Route path="/security/monitoring" element={<SecurityMonitoringPage />} />
          <Route path="/security/access-review" element={<SecurityAccessReviewPage />} />
          <Route path="/security/integrity" element={<DataIntegrityPage />} />
          <Route path="/operations/dependencies" element={<DependencyMonitoringPage />} />
          <Route path="/operations/api-contracts" element={<ApiContractPage />} />
          <Route path="/operations/readiness-checklist" element={<PlatformReadinessPage />} />
          <Route path="/operations/notification-ops" element={<NotificationOperationsDashboard />} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </BrowserRouter>
  );
}

