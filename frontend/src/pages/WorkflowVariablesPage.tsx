import React, { useState } from 'react';
import { Box, Typography, TextField, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import { getWorkflowVariables } from '../api/intelligence';
import type { WorkflowVariable } from '../api/intelligence';
import SearchIcon from '@mui/icons-material/Search';
import LockIcon from '@mui/icons-material/Lock';

const WorkflowVariablesPage: React.FC = () => {
  const [executionId, setExecutionId] = useState('');
  const [variables, setVariables] = useState<WorkflowVariable[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!executionId) return;
    setLoading(true);
    try {
      const res = await getWorkflowVariables(executionId);
      setVariables(res.data);
    } catch (err) {
      setVariables([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Dynamic Workflow Variables</Typography>
      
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
          Inspect Variables
        </Button>
      </Box>

      {variables.length > 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Key</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Value</TableCell>
                <TableCell>Updated At</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {variables.map((v) => (
                <TableRow key={v.id}>
                  <TableCell><strong>{v.variableKey}</strong></TableCell>
                  <TableCell><Chip label={v.variableType} size="small" /></TableCell>
                  <TableCell>
                    {v.secret ? (
                      <Chip icon={<LockIcon />} label="********" size="small" color="error" variant="outlined" />
                    ) : (
                      <code>{v.variableValue}</code>
                    )}
                  </TableCell>
                  <TableCell>{new Date(v.updatedAt || '').toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

export default WorkflowVariablesPage;
