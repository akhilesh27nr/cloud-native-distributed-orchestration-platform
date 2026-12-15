import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button, Chip } from '@mui/material';
import { getBusinessRules } from '../api/intelligence';
import type { BusinessRule } from '../api/intelligence';
import AddIcon from '@mui/icons-material/Add';

const RuleEnginePage: React.FC = () => {
  const [rules, setRules] = useState<BusinessRule[]>([]);

  useEffect(() => {
    getBusinessRules().then((res: any) => setRules(res.data)).catch(console.error);
  }, []);

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Platform Rule Engine</Typography>
        <Button variant="contained" startIcon={<AddIcon />}>Create Rule</Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Rule Name</TableCell>
              <TableCell>Expression (SpEL)</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rules.map((rule) => (
              <TableRow key={rule.id}>
                <TableCell><strong>{rule.name}</strong><br/><Typography variant="caption">{rule.description}</Typography></TableCell>
                <TableCell><code>{rule.conditionExpression}</code></TableCell>
                <TableCell>{rule.actionType}</TableCell>
                <TableCell>{rule.priority}</TableCell>
                <TableCell>
                  <Chip label={rule.active ? 'Active' : 'Disabled'} color={rule.active ? 'success' : 'default'} size="small" />
                </TableCell>
              </TableRow>
            ))}
            {rules.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center">No business rules defined.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default RuleEnginePage;
