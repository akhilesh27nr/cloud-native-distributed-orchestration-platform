import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, IconButton, Button, Alert, TablePagination } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTaskExecutions } from '../api/hooks/useTasks';
import { useGlobalEvents } from '../hooks/useGlobalEvents';
import { Eye } from 'lucide-react';
import { useAppStore } from '../hooks/useAppStore';
import { FilterBar, type FilterConfig } from '../components/ui/FilterBar';
import { RefreshButton } from '../components/ui/RefreshButton';
import { formatDateTime } from '../utils/formatters';

export function TaskExecutionsPage() {
  const navigate = useNavigate();
  const { namespaceId } = useAppStore();
  
  useGlobalEvents();

  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get('page') || '0', 10);
  const size = parseInt(searchParams.get('size') || '20', 10);
  const statusFilter = searchParams.get('status') || '';
  const searchFilter = searchParams.get('search') || '';

  const { data, isLoading, isError, error, refetch, isRefetching } = useTaskExecutions({
    namespaceId,
    page,
    size,
    status: statusFilter || undefined,
    // Assume API might support search eventually, pass it if needed, or just keep it in state
  });

  const content = (data?.items || []).filter((exec: any) => {
    if (!searchFilter) return true;
    const q = searchFilter.toLowerCase();
    return (
      exec.id?.toLowerCase().includes(q) ||
      exec.taskVersion?.taskDefinition?.taskKey?.toLowerCase().includes(q) ||
      (exec.businessReference || '').toLowerCase().includes(q)
    );
  });

  const handlePageChange = (_: unknown, newPage: number) => {
    setSearchParams(prev => { prev.set('page', newPage.toString()); return prev; });
  };

  const handleRowsPerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams(prev => { 
      prev.set('size', event.target.value); 
      prev.set('page', '0');
      return prev; 
    });
  };

  const handleFilterChange = (key: string, val: string) => {
    setSearchParams(prev => {
      if (val) prev.set(key, val);
      else prev.delete(key);
      prev.set('page', '0');
      return prev;
    });
  };

  const handleSearchChange = (val: string) => {
    handleFilterChange('search', val);
  };

  const handleClearFilters = () => {
    setSearchParams(prev => {
      prev.delete('search');
      prev.delete('status');
      prev.set('page', '0');
      return prev;
    });
  };

  if (!namespaceId) {
    return <Alert severity="warning">No namespace selected.</Alert>;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCEEDED': return 'success';
      case 'FAILED': return 'error';
      case 'RUNNING': return 'primary';
      case 'QUEUED': return 'warning';
      default: return 'default';
    }
  };

  const filters: FilterConfig[] = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { value: 'QUEUED', label: 'QUEUED' },
        { value: 'RUNNING', label: 'RUNNING' },
        { value: 'SUCCEEDED', label: 'SUCCEEDED' },
        { value: 'FAILED', label: 'FAILED' },
        { value: 'CANCELLED', label: 'CANCELLED' },
      ]
    }
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Task Executions</Typography>
        <RefreshButton isRefetching={isRefetching} onRefresh={() => refetch()} />
      </Box>

      {isError && (
        <Alert severity="error" sx={{ mb: 3 }}>Failed to load task executions. {(error as any)?.message}</Alert>
      )}

      <FilterBar
        searchPlaceholder="Search task key or reference..."
        searchValue={searchFilter}
        onSearchChange={handleSearchChange}
        filters={filters}
        filterValues={{ status: statusFilter }}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
      />

      <Card className="glass-panel" sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        {/* Desktop Table View */}
        <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Execution ID</TableCell>
                <TableCell>Task Key</TableCell>
                <TableCell>Business Ref</TableCell>
                <TableCell>Trigger</TableCell>
                <TableCell>Started At</TableCell>
                <TableCell>Duration</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>Loading...</TableCell>
                </TableRow>
              )}
              {!isLoading && content.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No task executions found.
                  </TableCell>
                </TableRow>
              )}
              {content.map((exec: any) => (
                <TableRow key={exec.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{exec.id.substring(0, 8)}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {exec.taskVersion?.taskDefinition?.taskKey}
                    {exec.applicationName && <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">{exec.applicationName}</Typography>}
                  </TableCell>
                  <TableCell sx={{ color: 'text.secondary', fontWeight: 600 }}>{exec.businessReference || '-'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{exec.triggerType}</TableCell>
                  <TableCell>{exec.startedAt ? formatDateTime(exec.startedAt) : 'Pending'}</TableCell>
                  <TableCell>{exec.durationMs ? `${exec.durationMs}ms` : '-'}</TableCell>
                  <TableCell>
                    <Chip 
                      label={exec.status} 
                      size="small" 
                      color={getStatusColor(exec.status) as any}
                      variant="outlined" 
                      sx={{ fontWeight: 600 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => navigate(`/task-executions/${exec.id}`)}>
                      <Eye size={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Mobile Card View */}
        <Box sx={{ display: { xs: 'block', md: 'none' }, p: 2 }}>
          {isLoading && <Typography align="center" color="text.secondary">Loading...</Typography>}
          {!isLoading && content.length === 0 && (
            <Typography align="center" color="text.secondary">No task executions found.</Typography>
          )}
          {content.map((exec: any) => (
            <Card key={exec.id} sx={{ mb: 2, p: 2, bgcolor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontFamily: 'monospace' }}>{exec.id.substring(0, 8)}</Typography>
                <Chip 
                  label={exec.status} 
                  size="small" 
                  color={getStatusColor(exec.status) as any}
                  variant="outlined" 
                  sx={{ fontWeight: 600 }}
                />
              </Box>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Key:</strong> {exec.taskVersion?.taskDefinition?.taskKey}
                {exec.applicationName && ` (${exec.applicationName})`}
              </Typography>
              {exec.businessReference && (
                <Typography variant="body2" sx={{ mb: 1 }}><strong>Ref:</strong> {exec.businessReference}</Typography>
              )}
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', mb: 1 }}>
                Trigger: {exec.triggerType}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                Started: {exec.startedAt ? formatDateTime(exec.startedAt) : 'Pending'}
              </Typography>
              <Button 
                size="small" 
                variant="outlined" 
                fullWidth 
                sx={{ mt: 2 }}
                onClick={() => navigate(`/task-executions/${exec.id}`)}
              >
                View Details
              </Button>
            </Card>
          ))}
        </Box>

        {data && (
          <TablePagination
            component="div"
            count={data.totalItems || 0}
            page={page}
            onPageChange={handlePageChange}
            rowsPerPage={size}
            onRowsPerPageChange={handleRowsPerPageChange}
            rowsPerPageOptions={[10, 20, 50, 100]}
          />
        )}
      </Card>
    </Box>
  );
}
