import React, { useState, useEffect, useMemo } from 'react';
import { Box, Typography, Chip, IconButton, MenuItem, Select, FormControl, InputLabel, Tooltip } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DashboardSection } from './DashboardSection';
import { Activity, RefreshCcw, Wifi, WifiOff } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { safeFormatDistanceToNow } from '../../utils/formatters';
import { StatusLight, type StatusColor } from '../ui/StatusLight';

export function DashboardActivityFeed() {
  const navigate = useNavigate();
  const { connectionState, recentEvents, reconnect } = useGlobalEventsContext();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('ALL');
  
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [timeWindow, setTimeWindow] = useState<string>('LIVE');

  useEffect(() => {
    if (connectionState === 'CONNECTED' || connectionState === 'OFFLINE') {
      setIsRefreshing(false);
    }
  }, [connectionState]);

  const handleReconnect = () => {
    if (connectionState !== 'CONNECTING') {
      setIsRefreshing(true);
      reconnect();
    }
  };

  const getEventIcon = (eventType: string) => {
    if (eventType.includes('WORKFLOW')) return 'W';
    if (eventType.includes('TASK')) return 'T';
    if (eventType.includes('ORDER')) return 'O';
    if (eventType.includes('SECURITY')) return 'S';
    return 'E';
  };

  const getEventColor = (eventType: string): any => {
    if (eventType.includes('FAILED') || eventType.includes('ERROR')) return 'error';
    if (eventType.includes('COMPLETED') || eventType.includes('SUCCESS')) return 'success';
    if (eventType.includes('STARTED') || eventType.includes('RUNNING')) return 'primary';
    return 'default';
  };

  const handleEventClick = (event: any) => {
    if (event.workflowExecutionId) {
      navigate(`/orchestration/workflows/${event.workflowExecutionId}`);
    } else if (event.taskExecutionId) {
      if (event.workflowId) navigate(`/orchestration/workflows/${event.workflowId}`);
    } else if (event.orderId) {
      navigate(`/orders/${event.orderId}`);
    } else if (event.workerId) {
      navigate(`/operations/workers/${event.workerId}`);
    }
  };

  const uniqueEventTypes = useMemo(() => {
    const types = new Set(recentEvents.map(e => e.eventType));
    return Array.from(types).sort();
  }, [recentEvents]);

  const getEventSeverity = (eventType: string) => {
    if (eventType.includes('FAILED') || eventType.includes('ERROR') || eventType.includes('CRITICAL')) return 'ERROR';
    if (eventType.includes('WARN') || eventType.includes('RETRY') || eventType.includes('TIMEOUT')) return 'WARNING';
    return 'INFO';
  };

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    const maxAgeMs =
      timeWindow === '5M' ? 5 * 60 * 1000 :
      timeWindow === '15M' ? 15 * 60 * 1000 :
      null;

    return recentEvents.filter((e: any) => {
      if (eventTypeFilter !== 'ALL' && e.eventType !== eventTypeFilter) return false;
      if (severityFilter !== 'ALL' && getEventSeverity(e.eventType || '') !== severityFilter) return false;
      if (maxAgeMs && e.timestamp) {
        const ts = new Date(e.timestamp).getTime();
        if (Number.isFinite(ts) && now - ts > maxAgeMs) return false;
      }
      return true;
    });
  }, [recentEvents, eventTypeFilter, severityFilter, timeWindow]);

  const renderFilters = () => (
    <Box sx={{ display: 'flex', gap: 1, px: 2, pb: 1, borderBottom: '1px solid var(--border-color)', overflowX: 'auto' }}>
      <FormControl size="small" variant="outlined" sx={{ minWidth: 120 }}>
        <InputLabel shrink>Event Type</InputLabel>
        <Select
          value={eventTypeFilter}
          onChange={(e) => setEventTypeFilter(e.target.value)}
          label="Event Type"
          displayEmpty
        >
          <MenuItem value="ALL">All Events</MenuItem>
          {uniqueEventTypes.map(type => (
            <MenuItem key={type} value={type}>{type}</MenuItem>
          ))}
        </Select>
      </FormControl>

      <FormControl size="small" variant="outlined" sx={{ minWidth: 120 }}>
        <InputLabel shrink>Severity</InputLabel>
        <Select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} label="Severity">
          <MenuItem value="ALL">All Severities</MenuItem>
          <MenuItem value="INFO">Info / Success</MenuItem>
          <MenuItem value="WARNING">Warning / Retry</MenuItem>
          <MenuItem value="ERROR">Error / Failed</MenuItem>
        </Select>
      </FormControl>

      <FormControl size="small" variant="outlined" sx={{ minWidth: 120 }}>
        <InputLabel shrink>Time Window</InputLabel>
        <Select value={timeWindow} onChange={(e) => setTimeWindow(e.target.value)} label="Time Window">
          <MenuItem value="LIVE">All Live Buffer</MenuItem>
          <MenuItem value="5M">Last 5 Minutes</MenuItem>
          <MenuItem value="15M">Last 15 Minutes</MenuItem>
        </Select>
      </FormControl>
    </Box>
  );

  return (
    <DashboardSection
      title="Live Activity Feed"
      icon={<Activity size={20} />}
      isLoading={false}
      isError={false}
      isEmpty={false}
      action={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'background.paper', px: 1, borderRadius: 1, border: '1px solid var(--border-color)' }}>
          <StatusLight 
            status={connectionState === 'CONNECTED' ? 'active' : (connectionState === 'CONNECTING' ? 'warning' : 'offline')} 
          />
          <Typography variant="caption" color="text.secondary" sx={{ mr: 1, fontWeight: 500 }}>
            {connectionState}
          </Typography>
          <Typography variant="caption" color="text.disabled" sx={{ mr: 1 }}>
            {recentEvents.length > 0 ? safeFormatDistanceToNow((recentEvents[0] as any).timestamp, 'Just now') : 'No events yet'}
          </Typography>
          <IconButton size="small" onClick={handleReconnect} disabled={isRefreshing || connectionState === 'CONNECTED'}>
            {connectionState === 'CONNECTED' ? <Wifi size={14} /> : <WifiOff size={14} />}
          </IconButton>
        </Box>
      }
    >
      {renderFilters()}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1, maxHeight: 400, overflowY: 'auto' }}>
        {filteredEvents.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography color="text.secondary">No events match the current filters.</Typography>
          </Box>
        ) : (
          filteredEvents.map((event, index) => {
            const key = (event as any).id || (event as any).eventId || `${event.eventType}-${(event as any).timestamp}-${index}`;
            const timestamp = (event as any).timestamp ? new Date((event as any).timestamp) : new Date();
            
            return (
              <Box 
                key={key} 
                onClick={() => handleEventClick(event)}
                sx={{ 
                  p: 1.5, 
                  borderBottom: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'action.hover' },
                  transition: 'background-color 0.2s'
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip 
                      label={getEventIcon(event.eventType)} 
                      size="small" 
                      color={getEventColor(event.eventType)} 
                      sx={{ width: 24, height: 24, '.MuiChip-label': { px: 1 } }}
                    />
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {event.eventType}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {safeFormatDistanceToNow(timestamp, 'Just now')}
                  </Typography>
                </Box>
                <Box sx={{ ml: 4 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {(event as any).message || (event as any).details || `Resource updated`}
                  </Typography>
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </DashboardSection>
  );
}
