import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Card, CardContent, CardActions, Button, Chip, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { getAutomationActions, triggerAutomation, getAutomationAudits } from '../api/intelligence';
import type { AutomationAction, AutomationAudit } from '../api/intelligence';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import HistoryIcon from '@mui/icons-material/History';

const AutomationCenterPage: React.FC = () => {
  const [actions, setActions] = useState<AutomationAction[]>([]);
  const [selectedAction, setSelectedAction] = useState<AutomationAction | null>(null);
  const [audits, setAudits] = useState<AutomationAudit[]>([]);

  useEffect(() => {
    getAutomationActions().then((res: any) => setActions(res.data)).catch(console.error);
  }, []);

  const handleTrigger = async (action: AutomationAction) => {
    if (window.confirm(`Trigger automation: ${action.name}?`)) {
      try {
        await triggerAutomation(action.id as string, {});
        alert('Automation triggered successfully.');
      } catch (err) {
        alert('Failed to trigger automation.');
      }
    }
  };

  const handleViewHistory = async (action: AutomationAction) => {
    try {
      const res: any = await getAutomationAudits(action.id as string);
      setAudits(res.data);
      setSelectedAction(action);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Platform Automation Center</Typography>
      
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {actions.map((action) => (
          <Box key={action.id} sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>{action.name}</Typography>
                <Box sx={{ mb: 2 }}>
                  <Chip label={action.actionType} size="small" color="primary" variant="outlined" sx={{ mr: 1 }} />
                  <Chip label={action.triggerType} size="small" color="secondary" variant="outlined" />
                </Box>
                <Typography variant="body2" color="textSecondary">
                  {action.active ? 'Active automation.' : 'Disabled.'}
                </Typography>
              </CardContent>
              <CardActions>
                <Button size="small" startIcon={<PlayArrowIcon />} onClick={() => handleTrigger(action)} disabled={!action.active}>
                  Run Now
                </Button>
                <Button size="small" startIcon={<HistoryIcon />} onClick={() => handleViewHistory(action)}>
                  Audit Logs
                </Button>
              </CardActions>
            </Card>
          </Box>
        ))}
      </Box>

      <Dialog open={!!selectedAction} onClose={() => setSelectedAction(null)} maxWidth="md" fullWidth>
        <DialogTitle>Audit Logs: {selectedAction?.name}</DialogTitle>
        <DialogContent dividers>
          {audits.map((audit) => (
            <Paper key={audit.id} sx={{ p: 2, mb: 2 }}>
              <Typography variant="subtitle2">{new Date(audit.createdAt || '').toLocaleString()} - {audit.triggeredBy}</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <Chip label={audit.executionStatus} color={audit.executionStatus === 'SUCCEEDED' ? 'success' : 'error'} size="small" sx={{ mr: 2 }} />
                <Typography variant="body2">{audit.executionResult}</Typography>
              </Box>
            </Paper>
          ))}
          {audits.length === 0 && <Typography>No executions recorded.</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedAction(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AutomationCenterPage;
