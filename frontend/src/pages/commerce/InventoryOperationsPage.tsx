import React from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button, CircularProgress } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAllInventory } from '../../api/commerce';
import { Warehouse, RefreshCw } from 'lucide-react';
import { StatusLight } from '../../components/ui/StatusLight';

export function InventoryOperationsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['all-inventory'],
    queryFn: () => fetchAllInventory(),
    refetchInterval: 30000,
  });

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Warehouse size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Inventory Operations</Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()}>Refresh</Button>
      </Box>

      {/* Analytics Summary */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total SKU Locations</Typography>
          <Typography variant="h4">{data?.totalItems || 0}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Low Stock Alerts</Typography>
          <Typography variant="h4" color="error.main">{data?.lowStockItems || 0}</Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Reserved</Typography>
          <Typography variant="h4" color="warning.main">
            {(data?.items || []).reduce((acc: any, item: any) => acc + (item.reservedQuantity || 0), 0)}
          </Typography>
        </Card>
        <Card className="glass-panel" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography color="text.secondary" variant="subtitle2">Total Available</Typography>
          <Typography variant="h4" color="success.main">
            {(data?.items || []).reduce((acc: any, item: any) => acc + (item.availableQuantity || 0), 0)}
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
                  <TableCell>Product ID</TableCell>
                  <TableCell>Product Name</TableCell>
                  <TableCell>Variant</TableCell>
                  <TableCell>Warehouse</TableCell>
                  <TableCell align="right">Available</TableCell>
                  <TableCell align="right">Reserved</TableCell>
                  <TableCell align="right">Sold</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items?.length === 0 && (
                  <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No inventory found.</TableCell></TableRow>
                )}
                {data?.items?.map((item: any) => {
                  const isLow = item.availableQuantity < 10;
                  const isOut = item.availableQuantity === 0;
                  return (
                    <TableRow key={`${item.productId}-${item.variantId}-${item.warehouseId}`} hover>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.productId}</TableCell>
                      <TableCell>{item.productName || 'Unknown Product'}</TableCell>
                      <TableCell>{item.variantId}</TableCell>
                      <TableCell>{item.warehouseId}</TableCell>
                      <TableCell align="right" sx={{ color: isOut ? 'error.main' : isLow ? 'warning.main' : 'success.main', fontWeight: 600 }}>
                        {item.availableQuantity}
                      </TableCell>
                      <TableCell align="right" sx={{ color: 'warning.main' }}>{item.reservedQuantity}</TableCell>
                      <TableCell align="right">{item.soldQuantity || 0}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <StatusLight status={isOut ? 'red' : isLow ? 'amber' : 'green'} />
                          <Typography sx={{ fontSize: '0.85rem' }}>
                            {isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'IN STOCK'}
                          </Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </Box>
  );
}
