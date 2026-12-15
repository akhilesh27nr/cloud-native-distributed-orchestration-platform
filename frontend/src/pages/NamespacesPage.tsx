import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Alert, CircularProgress, Button, Chip } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { FolderTree, Plus } from 'lucide-react';

export function NamespacesPage() {
  const { data: namespaces, isLoading, isError } = useQuery({
    queryKey: ['namespaces'],
    queryFn: async () => {
      const response = await apiClient.get('/namespaces');
      return response.data;
    },
  });

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 2 }}>
          <FolderTree size={28} />
          Namespaces
        </Typography>
        <Button startIcon={<Plus size={16} />} variant="contained" color="primary">
          Create Namespace
        </Button>
      </Box>

      {isError && (
        <Alert severity="error" sx={{ mb: 3 }}>Failed to load namespaces.</Alert>
      )}

      <Card className="glass-panel" sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>ID</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Created At</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4 }}><CircularProgress size={24} /></TableCell>
                </TableRow>
              )}
              {!isLoading && (!namespaces || namespaces.length === 0) && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No namespaces found.
                  </TableCell>
                </TableRow>
              )}
              {namespaces && namespaces.map((ns: any) => (
                <TableRow key={ns.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{ns.id}</TableCell>
                  <TableCell>{ns.name}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{ns.description}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{new Date(ns.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Chip label="ACTIVE" size="small" color="success" variant="outlined" sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}
