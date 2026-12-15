import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';
import { useNavigate } from 'react-router-dom';
import { commerceClient } from '../../api/commerce';

export function OrdersOperationsPage() {
  const navigate = useNavigate();

  const { data, isLoading, error } = useQuery({
    queryKey: ['orders-list'],
    queryFn: async () => {
      const res = await commerceClient.get('/orders?size=50');
      
      return res.data;
    },
    refetchInterval: 5000,
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DELIVERED': return 'var(--status-green)';
      case 'FAILED': return 'var(--status-red)';
      case 'PENDING': return 'var(--status-amber)';
      default: return 'var(--status-blue)';
    }
  };

  const columns: Column<any>[] = [
    {
      header: 'Order',
      width: '150px',
      accessor: (row) => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{row.orderNumber || row.orderId.substring(0, 8)}</span>
    },
    {
      header: 'Customer',
      width: '150px',
      accessor: (row) => row.customerDisplayName || (row.customerId ? row.customerId.substring(0, 8) : 'Guest')
    },
    {
      header: 'Value',
      width: '100px',
      accessor: (row) => `₹${row.totalAmount?.toLocaleString() || 0}`
    },
    {
      header: 'Items',
      width: '80px',
      accessor: (row) => row.itemCount || 0
    },
    {
      header: 'Payment',
      width: '120px',
      accessor: (row) => <span style={{ color: getStatusColor(row.paymentStatus) }}>{row.paymentStatus || 'PENDING'}</span>
    },
    {
      header: 'Inventory',
      width: '120px',
      accessor: (row) => <span style={{ color: getStatusColor(row.inventoryStatus) }}>{row.inventoryStatus || 'PENDING'}</span>
    },
    {
      header: 'Packing',
      width: '120px',
      accessor: (row) => <span style={{ color: getStatusColor(row.packingStatus) }}>{row.packingStatus || 'PENDING'}</span>
    },
    {
      header: 'Approval',
      width: '120px',
      accessor: (row) => <span style={{ color: getStatusColor(row.approvalStatus) }}>{row.approvalStatus || 'PENDING'}</span>
    },
    {
      header: 'Dispatch',
      width: '120px',
      accessor: (row) => <span style={{ color: getStatusColor(row.dispatchStatus) }}>{row.dispatchStatus || 'PENDING'}</span>
    },
    {
      header: 'Delivery',
      accessor: (row) => <span style={{ color: getStatusColor(row.deliveryStatus) }}>{row.deliveryStatus || 'PENDING'}</span>
    }
  ];

  return (
    <div className="flex-col h-full gap-4">
      <div className="flex-row justify-between items-center">
        <div className="flex-row items-center gap-2" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
          <ShoppingCart size={24} color="var(--accent-primary)" />
          ORDER OPERATIONS
        </div>
      </div>
      
      <div style={{ flex: 1, minHeight: '500px' }}>
        {isLoading ? (
          <div>Loading orders...</div>
        ) : error ? (
          <div style={{ color: 'var(--status-red)' }}>Failed to load orders.</div>
        ) : (
          <StreamingTable 
            data={data?.items || []}
            columns={columns}
            keyExtractor={(row) => row.orderId}
            onRowClick={(row) => navigate(`/orders/${row.orderId}`)}
            autoScroll={false}
          />
        )}
      </div>
    </div>
  );
}
