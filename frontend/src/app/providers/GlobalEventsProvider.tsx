import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../../hooks/useAppStore';
import type { OrchestrationEvent } from '../../hooks/useGlobalEvents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api/v1';

interface GlobalEventsContextType {
  connectionState: 'CONNECTING' | 'CONNECTED' | 'OFFLINE';
  lastEvent: OrchestrationEvent | null;
  lastEventAt: Date | null;
  recentEvents: OrchestrationEvent[];
  categorizedEvents: {
    workflow: OrchestrationEvent[];
    order: OrchestrationEvent[];
    customer: OrchestrationEvent[];
    worker: OrchestrationEvent[];
    system: OrchestrationEvent[];
    security: OrchestrationEvent[];
    business: OrchestrationEvent[];
    admin: OrchestrationEvent[];
  };
  reconnectAttempts: number;
  reconnect: () => void;
}

const GlobalEventsContext = createContext<GlobalEventsContextType | undefined>(undefined);

export const GlobalEventsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { liveUpdateEnabled, tenantId, namespaceId } = useAppStore();
  
  const [connectionState, setConnectionState] = useState<'CONNECTING' | 'CONNECTED' | 'OFFLINE'>('CONNECTING');
  const [lastEvent, setLastEvent] = useState<OrchestrationEvent | null>(null);
  const [lastEventAt, setLastEventAt] = useState<Date | null>(null);
  const [recentEvents, setRecentEvents] = useState<OrchestrationEvent[]>([]);
  const [categorizedEvents, setCategorizedEvents] = useState({
    workflow: [] as OrchestrationEvent[],
    order: [] as OrchestrationEvent[],
    customer: [] as OrchestrationEvent[],
    worker: [] as OrchestrationEvent[],
    system: [] as OrchestrationEvent[],
    security: [] as OrchestrationEvent[],
    business: [] as OrchestrationEvent[],
    admin: [] as OrchestrationEvent[]
  });
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenEventIdsRef = useRef<string[]>([]);
  const retryCount = useRef(0);
  const maxRetryDelay = 30000;

  const getCategory = useCallback((type = '') => {
    if (type.includes('WORKFLOW') || type.includes('TASK') || type.includes('NODE_')) return 'workflow';
    if (type.includes('ORDER') || ['PROCESSING', 'FAILED', 'DELIVERED', 'CANCELLED', 'PICKING_COMPLETED', 'PACKING_COMPLETED', 'DELIVERY_DISPATCHED', 'DELIVERY_COMPLETED'].includes(type)) return 'order';
    if (type.includes('USER') || type.includes('SESSION') || type.includes('HOMEPAGE') || type.includes('CATEGORY') || type.includes('PRODUCT') || type.includes('SEARCH') || type.includes('WISHLIST') || type.includes('CHECKOUT') || type.includes('CART')) return 'customer';
    if (type.includes('WORKER')) return 'worker';
    if (type.includes('QUEUE') || type.includes('INFRASTRUCTURE') || type.includes('HEALTH')) return 'system';
    if (type.includes('SECURITY') || type.includes('THREAT') || type.includes('VIOLATION') || type.includes('AUTH_') || type.includes('SESSION_INVALIDATED') || type.includes('AUDIT_')) return 'security';
    if (type.includes('PAYMENT') || type.includes('BUSINESS')) return 'business';
    if (type.includes('CONFIG') || type.includes('FEATURE') || type.includes('TENANT') || type.includes('NAMESPACE')) return 'admin';
    return 'system';
  }, []);

  useEffect(() => {
    let active = true;
    const hydrateRecentEvents = async () => {
      try {
        const { commerceClient } = await import('../../api/commerce');
        const res = await commerceClient.get('/events/recent?size=60');
        if (!active) return;
        const items: OrchestrationEvent[] = Array.isArray(res.data?.items) ? res.data.items : [];
        if (items.length === 0) return;

        setRecentEvents((prev) => {
          const map = new Map<string, OrchestrationEvent>();
          [...prev, ...items].forEach((ev) => {
            if (ev.eventId && !map.has(ev.eventId)) {
              map.set(ev.eventId, ev);
            }
          });
          return Array.from(map.values())
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 80);
        });

        setCategorizedEvents((prev) => {
          const next = { ...prev };
          (['workflow', 'order', 'customer', 'worker', 'system', 'security', 'business', 'admin'] as const).forEach((cat) => {
            const matching = items.filter((ev) => getCategory(ev.eventType) === cat);
            const map = new Map<string, OrchestrationEvent>();
            [...next[cat], ...matching].forEach((ev) => {
              if (ev.eventId && !map.has(ev.eventId)) map.set(ev.eventId, ev);
            });
            next[cat] = Array.from(map.values())
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, 50);
          });
          return next;
        });
      } catch {
        // Storefront backend unavailable or empty — ignore silently
      }
    };
    hydrateRecentEvents();
    return () => { active = false; };
  }, [tenantId, getCategory]);

  const connect = useCallback(() => {
    if (!liveUpdateEnabled || typeof EventSource === 'undefined') {
      setConnectionState('OFFLINE');
      return;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setConnectionState('CONNECTING');
    const es = new EventSource(`${API_BASE_URL}/events/stream`, { withCredentials: true });
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnectionState('CONNECTED');
      retryCount.current = 0;
      setReconnectAttempts(0);
      
      // Refetch queries after reconnecting
      if (namespaceId) {
        queryClient.invalidateQueries({ queryKey: ['dashboard', namespaceId] });
        queryClient.invalidateQueries({ queryKey: ['workflows', namespaceId] });
        queryClient.invalidateQueries({ queryKey: ['tasks', namespaceId] });
        queryClient.invalidateQueries({ queryKey: ['workers', namespaceId] });
      }
    };

    es.onerror = () => {
      setConnectionState('OFFLINE');
      es.close();
      eventSourceRef.current = null;
      
      const delay = Math.min(1000 * Math.pow(2, retryCount.current), maxRetryDelay);
      retryCount.current += 1;
      setReconnectAttempts(retryCount.current);
      
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, delay);
    };

    const handleSseEvent = (message: MessageEvent) => {
      try {
        let parsed: any = JSON.parse(message.data);
        if (typeof parsed === 'string') {
          try {
            parsed = JSON.parse(parsed);
          } catch {
            // keep string if not nested JSON
          }
        }
        if (!parsed || typeof parsed !== 'object' || parsed.type === 'heartbeat' || parsed.type === 'connected' || parsed.eventType === 'HEARTBEAT') return;
        if (!parsed.eventType && typeof parsed.input === 'string') {
          try {
            const inner = JSON.parse(parsed.input);
            if (inner && typeof inner === 'object') {
              parsed = { ...parsed, ...inner };
            }
          } catch {
            // keep outer payload
          }
        }
        const normalizedType = String(parsed.eventType || parsed.type || 'SYSTEM_EVENT');
        const rawTs = (parsed as any).timestamp;
        const parsedTs = rawTs ? new Date(rawTs) : null;
        const normalizedTimestamp = parsedTs && !Number.isNaN(parsedTs.getTime()) ? parsedTs.toISOString() : new Date().toISOString();
        const data: OrchestrationEvent = { ...parsed, eventType: normalizedType, timestamp: normalizedTimestamp };
        if (data.eventId) {
          if (seenEventIdsRef.current.includes(data.eventId)) return;
          seenEventIdsRef.current = [...seenEventIdsRef.current, data.eventId].slice(-200);
        }

        setLastEvent(data);
        setLastEventAt(new Date());
        
        const category = getCategory(data.eventType) as keyof typeof categorizedEvents;

        setCategorizedEvents((prev) => {
          const catList = [data, ...prev[category]].slice(0, 50);
          return { ...prev, [category]: catList };
        });

        setRecentEvents((prev) => {
          const newEvents = [data, ...prev];
          return newEvents.slice(0, 80); // Keep bounded history overall as well
        });

        // Targeted cache updates (Real-Time Synchronization without full refetch)
        if (namespaceId) {
          if (category === 'customer') {
            queryClient.invalidateQueries({ queryKey: ['active-customers'] });
            queryClient.invalidateQueries({ queryKey: ['active-sessions'] });
            queryClient.invalidateQueries({ queryKey: ['logs'] });
          }

          switch (data.eventType) {
            case 'WORKFLOW_STATUS_UPDATED':
            case 'WORKFLOW_CREATED':
            case 'WORKFLOW_RUNNING':
            case 'WORKFLOW_SUCCEEDED':
            case 'WORKFLOW_FAILED':
              queryClient.invalidateQueries({ queryKey: ['workflow-executions'] });
              queryClient.invalidateQueries({ queryKey: ['logs'] });
              if (data.workflowExecutionId) {
                queryClient.invalidateQueries({ queryKey: ['workflow-execution', undefined, undefined, data.workflowExecutionId] });
                queryClient.invalidateQueries({ queryKey: ['workflow-graph', data.workflowExecutionId] });
              }
              break;
            case 'TASK_STATUS_UPDATED':
              queryClient.invalidateQueries({ queryKey: ['task-executions'] });
              queryClient.invalidateQueries({ queryKey: ['logs'] });
              if (data.taskExecutionId) {
                queryClient.invalidateQueries({ queryKey: ['task-execution', undefined, undefined, data.taskExecutionId] });
                if (data.workflowExecutionId) {
                  queryClient.invalidateQueries({ queryKey: ['workflow-graph', data.workflowExecutionId] });
                }
              }
              break;
            case 'ORDER_UPDATED':
            case 'ORDER_CREATED':
            case 'ORDER_PROCESSING':
            case 'PAYMENT_UPDATED':
            case 'PAYMENT_COMPLETED':
            case 'PICKING_COMPLETED':
            case 'PACKING_COMPLETED':
            case 'PACKAGE_CREATED':
            case 'PACKAGE_UPDATED':
            case 'DELIVERY_UPDATED':
            case 'DELIVERY_DISPATCHED':
            case 'DELIVERY_COMPLETED':
            case 'TRACKING_UPDATED':
              queryClient.invalidateQueries({ queryKey: ['active-customers'] });
              queryClient.invalidateQueries({ queryKey: ['active-sessions'] });
              queryClient.invalidateQueries({ queryKey: ['orders-list'] });
              queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
              queryClient.invalidateQueries({ queryKey: ['active-orders-lifecycle'] });
              queryClient.invalidateQueries({ queryKey: ['orders-search'] });
              queryClient.invalidateQueries({ queryKey: ['logs'] });
              if ((data as any).orderId || (data as any).resourceId || (data as any).businessReference) {
                const id = (data as any).orderId || (data as any).resourceId || (data as any).businessReference;
                queryClient.invalidateQueries({ queryKey: ['investigation', id] });
                queryClient.invalidateQueries({ queryKey: ['order-timeline', id] });
              }
              break;
            case 'WORKER_STATUS_UPDATED':
            case 'WORKER_HEARTBEAT':
              queryClient.setQueriesData({ queryKey: ['workers', namespaceId] }, (oldData: any) => {
                if (!oldData) return oldData;
                if (Array.isArray(oldData)) {
                  return oldData.map((item: any) => 
                      item.id === data.workerId 
                        ? { ...item, status: data.status || item.status, lastHeartbeatAt: data.timestamp || item.lastHeartbeatAt } 
                        : item
                  );
                } else if (oldData.items && Array.isArray(oldData.items)) {
                  return {
                    ...oldData,
                    items: oldData.items.map((item: any) => 
                      item.id === data.workerId 
                        ? { ...item, status: data.status || item.status, lastHeartbeatAt: data.timestamp || item.lastHeartbeatAt } 
                        : item
                    )
                  };
                }
                return oldData;
              });
              break;
            case 'QUEUE_METRICS_UPDATED':
              queryClient.invalidateQueries({ queryKey: ['rabbitmq-queues'] });
              queryClient.invalidateQueries({ queryKey: ['scaling-status'] });
              break;
          }
          
          // Always debounce a dashboard refresh since it aggregates everything
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });

          if (data.eventType === 'NOTIFICATION_CREATED' || data.eventType === 'NOTIFICATION_UPDATED') {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
          }

          if (category === 'security') {
            queryClient.invalidateQueries({ queryKey: ['security'] });
            queryClient.invalidateQueries({ queryKey: ['audit-events'] });
          }
          
          if (category === 'admin') {
            if (data.eventType.includes('CONFIG')) {
              queryClient.invalidateQueries({ queryKey: ['platform-configs'] });
              queryClient.invalidateQueries({ queryKey: ['config-history'] });
            }
            if (data.eventType.includes('FEATURE')) queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
            if (data.eventType.includes('TENANT')) queryClient.invalidateQueries({ queryKey: ['tenants'] });
            if (data.eventType.includes('NAMESPACE')) queryClient.invalidateQueries({ queryKey: ['namespaces'] });
          }
        }
      } catch (err) {
        console.error('Failed to parse SSE event', err);
      }
    };

    es.onmessage = handleSseEvent;
    es.addEventListener('execution-update', handleSseEvent);
    [
      'TASK_STATUS_UPDATED',
      'WORKFLOW_STATUS_UPDATED',
      'WORKFLOW_CREATED',
      'WORKFLOW_RUNNING',
      'WORKFLOW_SUCCEEDED',
      'WORKFLOW_FAILED',
      'QUEUE_METRICS_UPDATED',
      'INFRASTRUCTURE_HEALTH_UPDATED',
      'NOTIFICATION_CREATED',
      'ORDER_PROCESSING',
      'ORDER_CREATED',
      'WORKER_HEARTBEAT',
      'WORKER_STATUS_UPDATED',
    ].forEach((eventName) => es.addEventListener(eventName, handleSseEvent));

  }, [liveUpdateEnabled, namespaceId, queryClient]);

  useEffect(() => {
    connect();
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return (
    <GlobalEventsContext.Provider value={{ connectionState, lastEvent, lastEventAt, recentEvents, categorizedEvents, reconnectAttempts, reconnect: connect }}>
      {children}
    </GlobalEventsContext.Provider>
  );
};

export const useGlobalEventsContext = () => {
  const context = useContext(GlobalEventsContext);
  if (context === undefined) {
    throw new Error('useGlobalEventsContext must be used within a GlobalEventsProvider');
  }
  return context;
};
