import { useGlobalEventsContext } from '../app/providers/GlobalEventsProvider';

export type OrchestrationEvent = {
  eventId: string;
  eventType: string;
  workflowExecutionId?: string;
  workflowNodeExecutionId?: string;
  taskExecutionId?: string;
  workerId?: string;
  nodeKey?: string;
  status?: string;
  timestamp: string;
  completedAt?: string;
  sessionId?: string;
  customerId?: string;
  businessReferenceId?: string;
  orderId?: string;
  payload?: Record<string, unknown>;
};

// Re-export the context hook under the old name for backward compatibility
export const useGlobalEvents = () => useGlobalEventsContext();
