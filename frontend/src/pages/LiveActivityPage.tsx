import React, { useState, useMemo } from 'react';
import { useGlobalEventsContext } from '../app/providers/GlobalEventsProvider';
import { StreamingTable, type Column } from '../components/ui/StreamingTable';
import { Activity, Play, Pause, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function LiveActivityPage() {
  const { recentEvents } = useGlobalEventsContext();
  const navigate = useNavigate();
  const [isPaused, setIsPaused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'CUSTOMER' | 'ORDER' | 'WORKFLOW'>('ALL');
  // Keep a local frozen copy if paused
  const [frozenEvents, setFrozenEvents] = useState<any[]>([]);

  // When pause is toggled, capture the current events
  const handleTogglePause = () => {
    if (!isPaused) {
      setFrozenEvents(recentEvents);
    }
    setIsPaused(!isPaused);
  };

  const displayEvents = isPaused ? frozenEvents : recentEvents;

  const filteredEvents = useMemo(() => {
    return displayEvents.filter(e => {
      const type = String(e.eventType || '');
      if (categoryFilter === 'CUSTOMER' && !(e.sourceApplication === 'SHOPSPHERE' || type.includes('USER') || type.includes('SESSION') || type.includes('PRODUCT') || type.includes('CATEGORY') || type.includes('HOMEPAGE') || type.includes('CART'))) return false;
      if (categoryFilter === 'ORDER' && !(type.includes('ORDER') || e.orderId || e.businessReferenceType === 'ORDER')) return false;
      if (categoryFilter === 'WORKFLOW' && !(type.includes('WORKFLOW') || type.includes('TASK') || e.workflowExecutionId)) return false;

      if (!searchTerm) return true;
      const lower = searchTerm.toLowerCase();
      return (
        type.toLowerCase().includes(lower) ||
        (e.workflowExecutionId && e.workflowExecutionId.toLowerCase().includes(lower)) ||
        (e.orderId && e.orderId.toLowerCase().includes(lower)) ||
        (e.sessionId && e.sessionId.toLowerCase().includes(lower)) ||
        (e.customerName && String(e.customerName).toLowerCase().includes(lower)) ||
        (e.status && String(e.status).toLowerCase().includes(lower)) ||
        (e.metadata?.currentAction && String(e.metadata.currentAction).toLowerCase().includes(lower)) ||
        (e.metadata?.currentUrl && String(e.metadata.currentUrl).toLowerCase().includes(lower))
      );
    });
  }, [displayEvents, searchTerm, categoryFilter]);

  const columns: Column<any>[] = [
    {
      header: 'Time',
      width: '120px',
      accessor: (row) => <span style={{ color: 'var(--color-text-secondary)' }}>{new Date(row.timestamp).toLocaleTimeString()}</span>
    },
    {
      header: 'Event Type',
      width: '230px',
      accessor: (row) => (
        <span style={{ 
          color: row.eventType.includes('ERROR') || row.eventType.includes('FAIL') ? 'var(--status-red)' : 
                 row.eventType.includes('START') || row.eventType.includes('RUNNING') ? 'var(--status-blue)' :
                 row.eventType.includes('SUCCESS') || row.eventType.includes('COMPLETED') ? 'var(--status-green)' :
                 'var(--accent-primary)',
          fontWeight: 600,
          fontSize: '0.8rem'
        }}>
          {row.eventType}
        </span>
      )
    },
    {
      header: 'Context / Target',
      accessor: (row) => {
        if (row.payload && row.payload.message) {
          return <span>{row.payload.message}</span>;
        }
        const meta = row.metadata || row.payload || {};
        const parts = [];
        if (row.customerName) parts.push(`User: ${row.customerName}`);
        if (meta.currentAction) parts.push(meta.currentAction);
        else if (meta.productName) parts.push(meta.productName);
        else if (meta.currentPage || meta.currentUrl) parts.push(`Page: ${meta.currentPage || meta.currentUrl}`);
        if (row.orderNumber) parts.push(`Order: ${row.orderNumber}`);
        else if (row.orderId) parts.push(`Order: ${row.orderId.substring(0, 8)}`);
        if (row.workflowExecutionId) parts.push(`WF: ${row.workflowExecutionId.substring(0, 8)}`);
        if (row.taskExecutionId) parts.push(`Task: ${row.taskExecutionId.substring(0, 8)}`);
        if (row.sessionId && !row.customerName) parts.push(`Session: ${row.sessionId.substring(0, 8)}`);
        
        let context = parts.join(' | ');
        if (row.status) {
          context += ` ➔ ${row.status}`;
        }
        return <span style={{ fontFamily: 'monospace' }}>{context || 'System Event'}</span>;
      }
    }
  ];

  const handleRowClick = (row: any) => {
    if (row.orderId) navigate(`/orders/${row.orderId}`);
    else if (row.workflowExecutionId) navigate(`/orchestration/workflows/${row.workflowExecutionId}`);
    else if (row.sessionId) navigate(`/customers/sessions/${row.sessionId}`);
    else if (row.workerId) navigate(`/infrastructure/workers`);
  };

  return (
    <div className="flex-col h-full gap-4">
      <div className="flex-row justify-between items-center" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div className="flex-row items-center gap-2" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
          <Activity size={24} color="var(--accent-primary)" />
          Live Activity Stream ({filteredEvents.length})
        </div>
        
        <div className="flex-row gap-2" style={{ flexWrap: 'wrap' }}>
          {(['ALL', 'CUSTOMER', 'ORDER', 'WORKFLOW'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              style={{
                background: categoryFilter === cat ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                color: '#fff',
                border: '1px solid var(--border-subtle)',
                borderRadius: '4px',
                padding: '6px 12px',
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              {cat}
            </button>
          ))}
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--color-text-muted)' }} />
            <input 
              type="text" 
              placeholder="Filter events..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '4px',
                padding: '8px 12px 8px 32px',
                color: 'white',
                outline: 'none',
                width: '250px'
              }}
            />
          </div>
          
          <button 
            onClick={handleTogglePause}
            style={{
              background: isPaused ? 'var(--status-amber)' : 'var(--bg-secondary)',
              color: isPaused ? '#000' : 'white',
              border: '1px solid var(--border-subtle)',
              borderRadius: '4px',
              padding: '8px 16px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: 600
            }}
          >
            {isPaused ? <Play size={16} /> : <Pause size={16} />}
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>
        </div>
      </div>
      
      <div style={{ flex: 1, minHeight: '600px' }}>
        <StreamingTable 
          data={filteredEvents}
          columns={columns}
          keyExtractor={(row) => row.eventId || Math.random().toString()}
          onRowClick={handleRowClick}
          autoScroll={!isPaused}
          maxHeight="100%"
        />
      </div>
    </div>
  );
}
