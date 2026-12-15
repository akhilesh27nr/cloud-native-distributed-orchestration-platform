import React, { useState } from 'react';
import { Box, Typography, TextField, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { getCheckpoints, restoreCheckpoint } from '../api/intelligence';
import type { WorkflowCheckpoint } from '../api/intelligence';
import SearchIcon from '@mui/icons-material/Search';
import SettingsBackupRestoreIcon from '@mui/icons-material/SettingsBackupRestore';

const WorkflowCheckpointsPage: React.FC = () => {
  const [executionId, setExecutionId] = useState('');
  const [checkpoints, setCheckpoints] = useState<WorkflowCheckpoint[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!executionId) return;
    setLoading(true);
    try {
      const res = await getCheckpoints(executionId);
      setCheckpoints(res.data);
    } catch (err) {
      setCheckpoints([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (id: string) => {
    if (window.confirm('Restore from this checkpoint? A new execution will be spawned from this state.')) {
      try {
        await restoreCheckpoint(id);
        alert('Checkpoint restored successfully! Check Workflow Executions for the new instance.');
      } catch (err) {
        alert('Failed to restore checkpoint.');
      }
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Workflow Checkpoints</Typography>
      
      <Box sx={{ display: 'flex', gap: 2, mb: 4, p: 2 }} component={Paper}>
        <TextField 
          label="Workflow Execution ID" 
          variant="outlined" 
          fullWidth 
          value={executionId} 
          onChange={(e) => setExecutionId(e.target.value)} 
          onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
        />
        <Button variant="contained" onClick={handleSearch} disabled={loading || !executionId} startIcon={<SearchIcon />}>
          View Checkpoints
        </Button>
      </Box>

      {checkpoints.length > 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Checkpoint Name</TableCell>
                <TableCell>Created By</TableCell>
                <TableCell>Created At</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {checkpoints.map((cp) => (
                <TableRow key={cp.id}>
                  <TableCell><strong>{cp.checkpointName}</strong></TableCell>
                  <TableCell>{cp.createdBy}</TableCell>
                  <TableCell>{new Date(cp.createdAt || '').toLocaleString()}</TableCell>
                  <TableCell>
                    <Button 
                      variant="outlined" 
                      color="secondary" 
                      size="small" 
                      startIcon={<SettingsBackupRestoreIcon />}
                      onClick={() => handleRestore(cp.id as string)}
                    >
                      Restore
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

export default WorkflowCheckpointsPage;
