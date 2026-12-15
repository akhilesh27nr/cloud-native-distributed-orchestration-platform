import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, CircularProgress, Chip } from '@mui/material';
import { apiClient } from '../api/client';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';

const PlatformValidationPage: React.FC = () => {
  const [state, setState] = useState<any>(null);

  useEffect(() => {
    // Reusing the existing Readiness API endpoint from the previous iteration, 
    // now populated by our new PlatformReadinessEngine
    apiClient.get('/v1/compliance/readiness/current')
       .then((res: any) => setState(res.data))
       .catch(console.error);
  }, []);

  if (!state) return <Box sx={{ p: 3 }}><CircularProgress /></Box>;

  const checks = state.validationPayload ? JSON.parse(state.validationPayload) : [];

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Active Platform Validation Engine</Typography>
      
      <Paper sx={{ p: 3, mb: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h6">Overall Readiness Score</Typography>
          <Typography variant="body2" color="textSecondary">Last Checked: {new Date(state.checkedAt).toLocaleString()}</Typography>
        </Box>
        <Typography variant="h2" color={state.readinessScore > 80 ? 'success.main' : 'error.main'}>
          {state.readinessScore}%
        </Typography>
      </Paper>

      <Typography variant="h6" gutterBottom>Live Validation Checks</Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {checks.map((check: any, idx: number) => (
          <Box key={idx}>
            <Paper sx={{ p: 2, display: 'flex', alignItems: 'flex-start', gap: 2 }}>
              {check.status === 'PASS' ? (
                <CheckCircleIcon color="success" />
              ) : (
                <ErrorIcon color="error" />
              )}
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="subtitle1"><strong>{check.name}</strong></Typography>
                <Typography variant="body2" color="textSecondary">{check.evidence}</Typography>
                {check.remediation && (
                  <Box sx={{ mt: 1 }}>
                    <Chip label={`Remediation: ${check.remediation}`} size="small" color="warning" />
                  </Box>
                )}
              </Box>
              <Chip label={check.status} color={check.status === 'PASS' ? 'success' : 'error'} />
            </Paper>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default PlatformValidationPage;
