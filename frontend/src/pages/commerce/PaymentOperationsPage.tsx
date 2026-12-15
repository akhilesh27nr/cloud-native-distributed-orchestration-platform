import React from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAllPayments } from '../../api/commerce';
import { CreditCard, RefreshCw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';
import { formatCurrency } from '../../utils/formatters';

export function PaymentOperationsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['all-payments'],
    queryFn: () => fetchAllPayments(),
    refetchInterval: 15000,
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'APPROVED':
      case 'CAPTURED':
        return 'success';
      case 'FAILED':
      case 'DECLINED':
      case 'TIMEOUT':
        return 'error';
      default:
        return 'warning';
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <CreditCard size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Payment Operations</Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()}>Refresh</Button>
      </Box>

      {/* Analytics Summary */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Payments</Typography>
          <Typography variant="h4">{data?.totalItems || 0}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Successful Volume</Typography>
          <Typography variant="h4">
            {formatCurrency((data?.items || []).filter((p: any) => p.status === 'APPROVED' || p.status === 'CAPTURED').reduce((acc: any, p: any) => acc + (p.amount || 0), 0) * 100, 'INR')}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Failed / Retries</Typography>
          <Typography variant="h4" color="error.main">
            {(data?.items || []).filter((p: any) => p.status === 'FAILED' || p.status === 'TIMEOUT').length}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Pending Capture</Typography>
          <Typography variant="h4" color="warning.main">
            {(data?.items || []).filter((p: any) => p.status === 'AUTHORIZED' || p.status === 'PENDING').length}
          </Typography>
        </Card>
      </Box>

      <Card className="glass-panel" sx={{ flexGrow: 1 }}>
        {isLoading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Box sx={{ p: 4, color: 'var(--status-red)' }}>Error: {(error as any).message}</Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                  <TableCell>Payment ID</TableCell>
                  <TableCell>Order ID</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Gateway</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Processor Time</TableCell>
                  <TableCell>Timestamp</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items?.length === 0 && (
                  <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No payments found.</TableCell></TableRow>
                )}
                {data?.items?.map((payment: any) => (
                  <TableRow key={payment.paymentId} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{payment.paymentId}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{payment.orderId}</TableCell>
                    <TableCell>{payment.customerId || 'Guest'}</TableCell>
                    <TableCell>{payment.provider || 'STRIPE'}</TableCell>
                    <TableCell>{formatCurrency(payment.amount * 100, payment.currency || 'INR')}</TableCell>
                    <TableCell>
                      <Chip label={payment.status} size="small" color={getStatusColor(payment.status)} variant="outlined" />
                      {payment.failureReason && (
                        <Typography sx={{ display: 'block', mt: 0.5, fontSize: '0.75rem', color: 'error.main' }}>
                          {payment.failureReason}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{payment.processingDuration ? `${payment.processingDuration}ms` : '-'}</TableCell>
                    <TableCell>{new Date(payment.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </Box>
  );
}
