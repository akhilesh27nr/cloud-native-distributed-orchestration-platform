import React, { useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Box, Typography, Button, Card, Chip, CircularProgress, IconButton } from '@mui/material';
import { updatePackageStatus } from '../../api/commerce';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, XCircle, RotateCcw, ArrowLeft, ClipboardList, Package as PackageIcon } from 'lucide-react';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';
import { StatusLight } from '../../components/ui/StatusLight';

export function PackageDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lastEvent } = useGlobalEventsContext();

  const { data: pkg, isLoading, isError, error } = useQuery({
    queryKey: ['package', id],
    queryFn: async () => {
      if (!id) throw new Error('Package ID required');
      const { fetchPackageDetails } = await import('../../api/commerce');
      return fetchPackageDetails(id);
    },
    enabled: !!id
  });

  const mutation = useMutation({
    mutationFn: ({ decision }: { decision: string }) => updatePackageStatus(id!, decision, 'Operator manual decision'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['package', id] });
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    }
  });

  // Real-Time SSE (178)
  useEffect(() => {
    if (!lastEvent || !pkg) return;
    if (lastEvent.eventType.startsWith('PACKAGE_') || lastEvent.eventType.startsWith('ORDER_')) {
      if (lastEvent.businessReferenceId === id || lastEvent.orderId === pkg.orderId) {
        queryClient.invalidateQueries({ queryKey: ['package', id] });
      }
    }
  }, [lastEvent, id, pkg, queryClient]);

  const handleDecision = (decision: string) => {
    if (window.confirm(`Confirm: ${decision} package ${id}?`)) {
      mutation.mutate({ decision });
    }
  };

  if (isLoading) {
    return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  }

  if (isError || !pkg) {
    return <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error loading package details: {(error as any)?.message}</Box>;
  }

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton onClick={() => navigate('/commerce/packaging')} sx={{ color: 'text.secondary' }}>
            <ArrowLeft />
          </IconButton>
          <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 2 }}>
            <PackageIcon color="var(--accent-primary)" />
            Package {pkg.packageId}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          {pkg.packageStatus !== 'APPROVED' && pkg.packageStatus !== 'DISPATCHED' && (
            <>
              <Button 
                variant="contained" 
                color="success" 
                startIcon={<CheckCircle />} 
                onClick={() => handleDecision('APPROVE')}
                disabled={mutation.isPending}
              >
                Approve
              </Button>
              <Button 
                variant="contained" 
                color="error" 
                startIcon={<XCircle />} 
                onClick={() => handleDecision('REJECT')}
                disabled={mutation.isPending}
              >
                Reject
              </Button>
              <Button 
                variant="contained" 
                color="warning" 
                startIcon={<RotateCcw />} 
                onClick={() => handleDecision('REPACK')}
                disabled={mutation.isPending}
              >
                Request Repack
              </Button>
            </>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        {/* Basic Info & Relationship (173) */}
        <Card className="glass-panel" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Package Info</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, fontSize: '0.85rem' }}>
            <Box>
              <Typography color="text.secondary">Order ID</Typography>
              <Link to={`/commerce/orders/${pkg.orderId}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 600 }}>
                {pkg.orderId}
              </Link>
            </Box>
            <Box>
              <Typography color="text.secondary">Status</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StatusLight status={pkg.packageStatus === 'APPROVED' ? 'green' : pkg.packageStatus === 'REJECTED' ? 'red' : 'amber'} />
                <Typography sx={{ fontWeight: 600 }}>{pkg.packageStatus}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography color="text.secondary">Approval Status</Typography>
              <Typography>{pkg.approvalStatus || 'N/A'}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Risk Flags</Typography>
              <Typography color={pkg.riskFlags ? 'error' : 'text.secondary'}>{pkg.riskFlags || 'None'}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Warehouse</Typography>
              <Typography>{pkg.warehouseId}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Weight / Dim</Typography>
              <Typography>{pkg.weight}kg, {pkg.dimensions}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary">Created At</Typography>
              <Typography>{new Date(pkg.createdAt).toLocaleString()}</Typography>
            </Box>
          </Box>
        </Card>

        {/* Packing Checklist (175) */}
        <Card className="glass-panel" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ClipboardList size={20} color="var(--accent-primary)" />
            Packing Checklist
          </Typography>
          {(!pkg.checklists || pkg.checklists.length === 0) ? (
            <Typography color="text.secondary">No checklist requirements for this package.</Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {pkg.checklists.map((check: any) => (
                <Box key={check.checklistItemId} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 500 }}>{check.checkType}</Typography>
                    {check.notes && <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{check.notes}</Typography>}
                  </Box>
                  <Chip 
                    label={check.status} 
                    size="small" 
                    color={check.status === 'COMPLETED' ? 'success' : check.status === 'FAILED' ? 'error' : 'default'} 
                  />
                </Box>
              ))}
            </Box>
          )}
        </Card>
      </Box>

      {/* Package Items (174) */}
      <Card className="glass-panel" sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Package Items</Typography>
        {(!pkg.items || pkg.items.length === 0) ? (
          <Typography color="text.secondary">No items found in this package.</Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {pkg.items.map((item: any) => (
              <Box key={item.packageItemId} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{item.productNameSnapshot || item.productId}</Typography>
                  <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                    SKU: {item.sku || 'N/A'} | Item ID: {item.packageItemId}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 4, alignItems: 'center', textAlign: 'right' }}>
                  <Box>
                    <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>Expected</Typography>
                    <Typography sx={{ fontWeight: 600 }}>{item.expectedQuantity}</Typography>
                  </Box>
                  <Box>
                    <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>Packed</Typography>
                    <Typography sx={{ fontWeight: 600, color: item.quantity === item.expectedQuantity ? 'var(--status-green)' : 'var(--status-amber)' }}>
                      {item.quantity}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Card>
    </Box>
  );
}
