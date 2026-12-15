import { apiClient } from './client';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface AutoScalingPolicy {
  id?: string;
  name: string;
  description?: string;
  minWorkers: number;
  maxWorkers: number;
  scaleOutQueueDepthThreshold: number;
  scaleInQueueDepthThreshold: number;
  scaleOutUtilizationThreshold: number;
  scaleInUtilizationThreshold: number;
  cooldownSeconds: number;
  enabled: boolean;
}

export interface WorkflowTemplate {
  id?: string;
  name: string;
  description?: string;
  category?: string;
  tags?: string;
  templateVersion?: string;
  definitionJson?: string;
  published?: boolean;
  useCount?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformEnvironment {
  id?: string;
  name: string;
  envType: 'DEVELOPMENT' | 'TESTING' | 'QA' | 'STAGING' | 'PRODUCTION';
  status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE' | 'MAINTENANCE';
  currentVersion?: string;
  region?: string;
  baseUrl?: string;
  activeWorkers?: number;
  activeUsers?: number;
  activeOrders?: number;
  notes?: string;
}

export interface PlatformUpgrade {
  id?: string;
  fromVersion: string;
  toVersion: string;
  status?: 'PLANNED' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'ROLLED_BACK';
  environment?: string;
  migrationStatus?: string;
  rollbackVersion?: string;
  startedBy?: string;
  releaseNotes?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt?: string;
}

export interface UserDashboardPreference {
  id?: string;
  username?: string;
  theme?: string;
  widgetLayoutJson?: string;
  favoritePagesJson?: string;
  customKpisJson?: string;
  customFiltersJson?: string;
  savedDashboardsJson?: string;
  updatedAt?: string;
}

// â”€â”€â”€ Auto-Scaling â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchScalingPolicies = async (): Promise<AutoScalingPolicy[]> => {
  const { data } = await apiClient.get('/scaling/policies');
  return data;
};

export const createScalingPolicy = async (policy: AutoScalingPolicy): Promise<AutoScalingPolicy> => {
  const { data } = await apiClient.post('/scaling/policies', policy);
  return data;
};

export const updateScalingPolicy = async (id: string, policy: AutoScalingPolicy): Promise<AutoScalingPolicy> => {
  const { data } = await apiClient.put(`/scaling/policies/${id}`, policy);
  return data;
};

export const deleteScalingPolicy = async (id: string): Promise<void> => {
  await apiClient.delete(`/scaling/policies/${id}`);
};

export const fetchScalingStatus = async (): Promise<any> => {
  const { data } = await apiClient.get('/scaling/status');
  return data;
};

export const evaluateScaling = async (): Promise<any> => {
  const { data } = await apiClient.post('/scaling/evaluate', {});
  return data;
};

export const fetchScalingHistory = async (page = 0, size = 50): Promise<any> => {
  const { data } = await apiClient.get('/scaling/history', { params: { page, size } });
  return data;
};

// â”€â”€â”€ Load Balancing â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchLoadBalancingStatus = async (): Promise<any> => {
  const { data } = await apiClient.get('/scaling/load-balancing');
  return data;
};

// â”€â”€â”€ Multi-Region â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchRegions = async (): Promise<any[]> => {
  const { data } = await apiClient.get('/infrastructure/regions');
  return data;
};

// â”€â”€â”€ Cell Architecture â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchCells = async (): Promise<any[]> => {
  const { data } = await apiClient.get('/infrastructure/cells');
  return data;
};

// â”€â”€â”€ Cost Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchCostEstimate = async (period = 'daily'): Promise<any> => {
  const { data } = await apiClient.get('/infrastructure/cost', { params: { period } });
  return data;
};

// â”€â”€â”€ Resource Quotas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchAllQuotas = async (): Promise<any[]> => {
  const { data } = await apiClient.get('/quotas');
  return data;
};

export const fetchQuotaSummary = async (): Promise<any> => {
  const { data } = await apiClient.get('/quotas/summary');
  return data;
};

export const updateQuota = async (tenantId: string, quota: any): Promise<any> => {
  const { data } = await apiClient.put(`/quotas/${tenantId}`, quota);
  return data;
};

// â”€â”€â”€ Workflow Templates â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchTemplates = async (): Promise<WorkflowTemplate[]> => {
  const { data } = await apiClient.get('/workflow-templates');
  return data;
};

export const createTemplate = async (template: WorkflowTemplate): Promise<WorkflowTemplate> => {
  const { data } = await apiClient.post('/workflow-templates', template);
  return data;
};

export const cloneTemplate = async (id: string, overrides?: Partial<WorkflowTemplate>): Promise<WorkflowTemplate> => {
  const { data } = await apiClient.post(`/workflow-templates/${id}/clone`, overrides ?? {});
  return data;
};

export const publishTemplate = async (id: string, published: boolean): Promise<WorkflowTemplate> => {
  const { data } = await apiClient.patch(`/workflow-templates/${id}/publish`, null, { params: { published } });
  return data;
};

export const deleteTemplate = async (id: string): Promise<void> => {
  await apiClient.delete(`/workflow-templates/${id}`);
};

// â”€â”€â”€ Environments â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchEnvironments = async (): Promise<PlatformEnvironment[]> => {
  const { data } = await apiClient.get('/environments');
  return data;
};

export const createEnvironment = async (env: PlatformEnvironment): Promise<PlatformEnvironment> => {
  const { data } = await apiClient.post('/environments', env);
  return data;
};

export const updateEnvironment = async (id: string, env: Partial<PlatformEnvironment>): Promise<PlatformEnvironment> => {
  const { data } = await apiClient.put(`/environments/${id}`, env);
  return data;
};

export const deleteEnvironment = async (id: string): Promise<void> => {
  await apiClient.delete(`/environments/${id}`);
};

// â”€â”€â”€ Upgrades â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchUpgrades = async (page = 0, size = 20): Promise<any> => {
  const { data } = await apiClient.get('/upgrades', { params: { page, size } });
  return data;
};

export const fetchCurrentVersion = async (): Promise<any> => {
  const { data } = await apiClient.get('/upgrades/current');
  return data;
};

export const planUpgrade = async (upgrade: PlatformUpgrade): Promise<PlatformUpgrade> => {
  const { data } = await apiClient.post('/upgrades', upgrade);
  return data;
};

export const startUpgrade = async (id: string): Promise<PlatformUpgrade> => {
  const { data } = await apiClient.post(`/upgrades/${id}/start`);
  return data;
};

export const completeUpgrade = async (id: string, success: boolean, reason?: string): Promise<PlatformUpgrade> => {
  const { data } = await apiClient.post(`/upgrades/${id}/complete`, { success: String(success), reason });
  return data;
};

export const rollbackUpgrade = async (id: string): Promise<PlatformUpgrade> => {
  const { data } = await apiClient.post(`/upgrades/${id}/rollback`);
  return data;
};

// â”€â”€â”€ Dashboard Preferences â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchMyPreferences = async (): Promise<UserDashboardPreference> => {
  const { data } = await apiClient.get('/preferences/dashboard');
  return data;
};

export const updateTheme = async (theme: string): Promise<UserDashboardPreference> => {
  const { data } = await apiClient.patch('/preferences/dashboard/theme', { theme });
  return data;
};

export const updateLayout = async (widgetLayoutJson: string): Promise<UserDashboardPreference> => {
  const { data } = await apiClient.patch('/preferences/dashboard/layout', { widgetLayoutJson });
  return data;
};

export const updateFavorites = async (favoritePagesJson: string): Promise<UserDashboardPreference> => {
  const { data } = await apiClient.patch('/preferences/dashboard/favorites', { favoritePagesJson });
  return data;
};

export const updateKpis = async (customKpisJson: string): Promise<UserDashboardPreference> => {
  const { data } = await apiClient.patch('/preferences/dashboard/kpis', { customKpisJson });
  return data;
};

export const resetPreferences = async (): Promise<void> => {
  await apiClient.delete('/preferences/dashboard');
};
