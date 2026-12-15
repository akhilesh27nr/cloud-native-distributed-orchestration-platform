import React from 'react';
import { Box, Typography, CircularProgress, IconButton, Tooltip } from '@mui/material';
import { Activity, ExternalLink, Network } from 'lucide-react';
import { StatusLight, type StatusColor } from '../ui/StatusLight';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

interface OrderWorkflowRelationshipProps {
  workflowData: any;
  isLoading: boolean;
  isError: boolean;
}

export function OrderWorkflowRelationship({ workflowData, isLoading, isError }: OrderWorkflowRelationshipProps) {
  const navigate = useNavigate();

  if (isLoading) return <Box sx={{ p: 3, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>;
  
  if (isError || !workflowData) {
    return (
      <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <Network size={32} color="var(--text-disabled)" style={{ marginBottom: 8 }} />
        <Typography variant="body2" color="text.secondary">Orchestration workflow relationship unavailable or not established for this order.</Typography>
      </Box>
    );
  }

  const getStatusColor = (status: string): StatusColor => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED':
      case 'CANCELLED': return 'error';
      case 'RUNNING': return 'active';
      default: return 'warning';
    }
  };

  const handleNavigate = () => {
    if (workflowData.workflowExecutionId) {
      navigate(`/orchestration/workflows/${workflowData.workflowExecutionId}`);
    }
  };

  return (
    <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)', height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Network size={20} color="var(--primary-color)" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Workflow Orchestration</Typography>
        </Box>
        <Tooltip title="View Workflow Execution Details">
          <IconButton onClick={handleNavigate} size="small" color="primary">
            <ExternalLink size={18} />
          </IconButton>
        </Tooltip>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Workflow Execution ID</Typography>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', cursor: 'pointer', '&:hover': { color: 'primary.main', textDecoration: 'underline' } }} onClick={handleNavigate}>
            {workflowData.workflowExecutionId}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Definition Name</Typography>
          <Typography variant="body2">{workflowData.workflowDefinitionName}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Status</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <StatusLight status={getStatusColor(workflowData.overallStatus)} pulse={workflowData.overallStatus === 'RUNNING'} />
            <Typography variant="body2">{workflowData.overallStatus}</Typography>
          </Box>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Current Node</Typography>
          <Typography variant="body2">{workflowData.currentNode || 'N/A'}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Started</Typography>
          <Typography variant="body2">{workflowData.startedTimestamp ? new Date(workflowData.startedTimestamp).toLocaleString() : 'N/A'}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Completed</Typography>
          <Typography variant="body2">{workflowData.completedTimestamp ? new Date(workflowData.completedTimestamp).toLocaleString() : 'N/A'}</Typography>
        </Box>
      </Box>
      
      {workflowData.failureReasons && workflowData.failureReasons.length > 0 && (
        <Box sx={{ mt: 3, p: 2, bgcolor: 'rgba(244, 67, 54, 0.1)', borderRadius: 1, border: '1px solid rgba(244, 67, 54, 0.2)' }}>
          <Typography variant="caption" sx={{ color: 'error.main', fontWeight: 600, display: 'block', mb: 0.5 }}>Workflow Failure Reasons</Typography>
          {workflowData.failureReasons.map((reason: string, idx: number) => (
            <Typography key={idx} variant="body2" sx={{ color: 'error.main' }}>• {reason}</Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}
