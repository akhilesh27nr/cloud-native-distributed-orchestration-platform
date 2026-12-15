import React, { useState, useEffect } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress, IconButton, Select, MenuItem, FormControl, InputLabel, Pagination } from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchAllPackages, updatePackageStatus } from '../../api/commerce';
import { Package, RefreshCw, CheckCircle, XCircle, RotateCcw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { Link, useNavigate } from 'react-router-dom';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

export function PackagingOperationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { lastEvent } = useGlobalEventsContext();
  
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(0);
  const size = 20;

  // Real-Time SSE Updates (178)
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.eventType.startsWith('PACKAGE_') || lastEvent.eventType.startsWith('ORDER_')) {
      // Invalidate both the list and the overview counts
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    }
  }, [lastEvent, queryClient]);

  // Main list query (172, 179)
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['packages', 'list', statusFilter, page, size],
    queryFn: () => {
      const filters: any = { page, size };
      if (statusFilter) filters.status = statusFilter;
      return fetchAllPackages(filters);
    },
  });

  // KPI Queries (171) - Authoritative metrics fetched individually
  const { data: totalData } = useQuery({ queryKey: ['packages', 'total'], queryFn: () => fetchAllPackages({ size: 1 }) });
  const { data: pickingData } = useQuery({ queryKey: ['packages', 'AWAITING_PICKING'], queryFn: () => fetchAllPackages({ status: 'AWAITING_PICKING', size: 1 }) });
  const { data: pendingApprovalData } = useQuery({ queryKey: ['packages', 'PENDING_APPROVAL'], queryFn: () => fetchAllPackages({ status: 'PENDING_APPROVAL', size: 1 }) });
  const { data: approvedData } = useQuery({ queryKey: ['packages', 'APPROVED'], queryFn: () => fetchAllPackages({ status: 'APPROVED', size: 1 }) });

  const mutation = useMutation({
    mutationFn: ({ id, decision }: { id: string, decision: string }) => updatePackageStatus(id, decision, 'Manual Operator Decision'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    }
  });

  const handleDecision = (id: string, decision: string) => {
    if (window.confirm(`Are you sure you want to ${decision} package ${id}?`)) {
      mutation.mutate({ id, decision });
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1600, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Package size={28} color="var(--accent-primary)" />
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Packaging Operations</Typography>
          </Box>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Manage warehouse packaging, approvals, and dispatch preparation.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => { queryClient.invalidateQueries({ queryKey: ['packages'] }); }}>
          Refresh Data
        </Button>
      </Box>

      {/* Analytics Summary (171) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Packages</Typography>
          <Typography variant="h4">{totalData?.totalItems ?? '-'}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Awaiting Picking</Typography>
          <Typography variant="h4" color="warning.main">
            {pickingData?.totalItems ?? '-'}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Pending Approval</Typography>
          <Typography variant="h4" color="primary.main">
            {pendingApprovalData?.totalItems ?? '-'}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Approved</Typography>
          <Typography variant="h4" color="success.main">
            {approvedData?.totalItems ?? '-'}
          </Typography>
        </Card>
      </Box>

      {/* Filters (179) */}
      <Card className="glass-panel" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Status Filter</InputLabel>
            <Select
              value={statusFilter}
              label="Status Filter"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0); // Reset page on filter change
              }}
            >
              <MenuItem value=""><em>All Statuses</em></MenuItem>
              <MenuItem value="AWAITING_PICKING">Awaiting Picking</MenuItem>
              <MenuItem value="PENDING_APPROVAL">Pending Approval</MenuItem>
              <MenuItem value="APPROVED">Approved</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
              <MenuItem value="DISPATCHED">Dispatched</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            Note: Complex searching by ID/Date is unsupported by the current backend API.
          </Typography>
        </Box>
      </Card>

      <Card className="glass-panel" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {isLoading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading packages. {error?.message}</Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <TableContainer sx={{ flexGrow: 1 }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                    <TableCell>Package ID</TableCell>
                    <TableCell>Order ID (Source)</TableCell>
                    <TableCell>Warehouse</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Approval</TableCell>
                    <TableCell>Weight / Dim</TableCell>
                    <TableCell>Flags</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data?.items?.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No packages found.</TableCell></TableRow>
                  )}
                  {data?.items?.map((pkg: any) => (
                    <TableRow key={pkg.packageId} hover>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        <Link to={`/commerce/packages/${pkg.packageId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>
                          {pkg.packageId}
                        </Link>
                      </TableCell>
                      {/* Explicit Order Relationship (173) */}
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        {pkg.orderId ? (
                          <Link to={`/commerce/orders/${pkg.orderId}`} style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>
                            {pkg.orderId}
                          </Link>
                        ) : 'N/A'}
                      </TableCell>
                      <TableCell>{pkg.warehouseId}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <StatusLight status={pkg.packageStatus === 'APPROVED' || pkg.packageStatus === 'DISPATCHED' ? 'green' : pkg.packageStatus === 'REJECTED' ? 'red' : 'amber'} />
                          <Typography sx={{ fontSize: '0.85rem' }}>{pkg.packageStatus}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{pkg.approvalStatus || 'NONE'}</TableCell>
                      <TableCell sx={{ fontSize: '0.85rem' }}>{pkg.weight}kg <br/> {pkg.dimensions || 'N/A'}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          {pkg.fragile === 1 && <Chip label="Fragile" size="small" color="warning" variant="outlined" />}
                          {pkg.restricted === 1 && <Chip label="Restricted" size="small" color="error" variant="outlined" />}
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                          <Button size="small" variant="outlined" onClick={() => navigate(`/commerce/packages/${pkg.packageId}`)}>
                            View
                          </Button>
                          {pkg.packageStatus !== 'APPROVED' && pkg.packageStatus !== 'DISPATCHED' && (
                            <>
                              <IconButton size="small" color="success" onClick={() => handleDecision(pkg.packageId, 'APPROVE')} title="Approve" disabled={mutation.isPending}>
                                <CheckCircle size={20} />
                              </IconButton>
                              <IconButton size="small" color="error" onClick={() => handleDecision(pkg.packageId, 'REJECT')} title="Reject" disabled={mutation.isPending}>
                                <XCircle size={20} />
                              </IconButton>
                              <IconButton size="small" color="warning" onClick={() => handleDecision(pkg.packageId, 'REPACK')} title="Request Repack" disabled={mutation.isPending}>
                                <RotateCcw size={20} />
                              </IconButton>
                            </>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            
            {data?.totalPages > 1 && (
              <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', borderTop: '1px solid var(--border-subtle)' }}>
                <Pagination 
                  count={data.totalPages} 
                  page={page + 1} 
                  onChange={(_, newPage) => setPage(newPage - 1)} 
                  color="primary" 
                />
              </Box>
            )}
          </Box>
        )}
      </Card>
    </Box>
  );
}
