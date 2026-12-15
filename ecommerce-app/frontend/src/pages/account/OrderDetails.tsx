import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Order } from '../../types';
import { CheckCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { handleProductImageError, resolveProductImage } from '../../utils/imageFallback';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

const STEP_LABELS: Record<string, string> = {
  ORDER_CREATED: 'Order Placed',
  PAYMENT_PENDING: 'Payment Pending',
  PAID: 'Payment Confirmed',
  PROCESSING: 'Processing',
  PACKED: 'Packed',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
};

export const OrderDetails: React.FC = () => {
  const { id } = useParams();
  const { token, sessionId } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const headers: Record<string, string> = { 'X-Session-ID': sessionId };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch(`${BACKEND_URL}/api/v1/orders/${id}`, { headers })
      .then(r => (r.ok ? r.json() : null))
      .then(orderData => {
        setOrder(orderData);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch order details:', err);
        setLoading(false);
      });
  }, [id, token, sessionId]);

  const handleCancel = async () => {
    if (!order) return;
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Session-ID': sessionId,
      };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${BACKEND_URL}/api/v1/orders/${id}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ version: order.version || 1, reason: 'Customer requested cancellation' }),
      });
      if (!res.ok) throw new Error('Cancel failed');
      setOrder({ ...order, orderStatus: 'CANCELLED' });
    } catch (e) {
      console.error(e);
      alert('Failed to cancel order.');
    }
  };

  if (loading) return <div className="container" style={{ padding: '40px 20px' }}><h2>Loading...</h2></div>;
  if (!order) return <div className="container" style={{ padding: '40px 20px' }}><h2>Order Not Found</h2></div>;

  const timelineSteps = ['ORDER_CREATED', 'PAYMENT_PENDING', 'PAID', 'PROCESSING', 'PACKED', 'DISPATCHED', 'DELIVERED'];
  const orderStatus = order.orderStatus || order.status || '';
  const currentStep = timelineSteps.indexOf(orderStatus) !== -1 ? timelineSteps.indexOf(orderStatus) : 0;
  const isCancelled = orderStatus === 'CANCELLED' || orderStatus === 'Cancelled';
  const isFailed = orderStatus === 'FAILED' || orderStatus === 'Failed';
  const isRefunded = orderStatus === 'REFUNDED' || orderStatus === 'Refunded';

  return (
    <div className="container" style={{ padding: '40px 20px', maxWidth: '1000px' }}>
      <div className="breadcrumbs" style={{ marginBottom: '20px' }}>
        <Link to="/account/orders">My Orders</Link> &gt; {order.orderId || order.id}
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px' }}>
        <div>
          <h1 style={{ margin: '0 0 10px 0' }}>Order #{order.orderId || order.id}</h1>
          <div style={{ color: '#64748b' }}>Placed on {new Date(order.createdAt || order.date || '').toLocaleString()}</div>
        </div>
        {!isCancelled && !isFailed && !isRefunded && orderStatus !== 'DELIVERED' && orderStatus !== 'Delivered' && (
          <button className="btn-primary" style={{ background: '#ef4444' }} onClick={handleCancel}>Cancel Order</button>
        )}
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '30px', marginBottom: '30px' }}>
        <h3 style={{ margin: '0 0 20px 0' }}>Tracking Timeline</h3>
        {isCancelled || isFailed || isRefunded ? (
          <div style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ display: 'inline-block', width: '20px', height: '20px', borderRadius: '50%', background: '#ef4444' }}></span>
            Order {orderStatus}
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
            <div style={{ position: 'absolute', top: '15px', left: '30px', right: '30px', height: '4px', background: '#e2e8f0', zIndex: 0 }}></div>
            <div style={{ position: 'absolute', top: '15px', left: '30px', width: `${(currentStep / (timelineSteps.length - 1)) * 100}%`, height: '4px', background: '#10b981', zIndex: 1, transition: 'width 0.5s ease' }}></div>
            
            {timelineSteps.map((step, idx) => (
              <div key={step} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 2, width: '100px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: idx <= currentStep ? '#10b981' : '#fff', border: idx <= currentStep ? 'none' : '4px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', marginBottom: '10px' }}>
                  {idx <= currentStep ? <CheckCircle size={20} /> : <div style={{ width: '10px', height: '10px', background: '#e2e8f0', borderRadius: '50%' }}></div>}
                </div>
                <div style={{ fontSize: '11px', textAlign: 'center', fontWeight: idx <= currentStep ? 'bold' : 'normal', color: idx <= currentStep ? '#0f172a' : '#64748b' }}>{STEP_LABELS[step] || step}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '30px' }}>
        <div style={{ flex: 2, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '30px' }}>
          <h3 style={{ margin: '0 0 20px 0' }}>Items in Order</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {order.items && order.items.map(item => (
              <div key={item.productId || item.id} style={{ display: 'flex', gap: '20px', paddingBottom: '20px', borderBottom: '1px solid #e2e8f0' }}>
                <img src={resolveProductImage(item.imageSnapshot || item.images?.[0])} alt={item.productNameSnapshot || item.name || 'Product'} onError={handleProductImageError} style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: '8px' }} />
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: '0 0 10px 0' }}>
                    <Link to={`/products/${item.slug || item.productId || item.id}`}>{item.productNameSnapshot || item.name}</Link>
                  </h4>
                  <div style={{ color: '#64748b', marginBottom: '10px' }}>Seller: {item.seller || 'ShopSphere'}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Qty: {item.quantity}</span>
                    <span style={{ fontWeight: 'bold' }}>₹{item.lineTotalMinorUnits != null ? (item.lineTotalMinorUnits / 100).toFixed(2) : (item.unitPrice ?? item.price ?? 0)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '30px' }}>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '30px' }}>
            <h3 style={{ margin: '0 0 20px 0' }}>Shipping Details</h3>
            <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>{order.shippingAddress?.fullName || 'Customer'}</div>
            <div style={{ color: '#64748b', lineHeight: '1.5', marginBottom: '10px' }}>
              {order.shippingAddress?.addressLine1 || 'N/A'},<br/>
              {order.shippingAddress?.city || 'N/A'}, {order.shippingAddress?.state || ''} {order.shippingAddress?.pinCode || ''}
            </div>
            <div style={{ color: '#64748b' }}>Phone: {order.shippingAddress?.mobile || 'N/A'}</div>
          </div>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '30px' }}>
            <h3 style={{ margin: '0 0 20px 0' }}>Payment Summary</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#64748b' }}>
              <span>Payment Method</span>
              <span>{order.paymentMethod || 'Online'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #e2e8f0', fontWeight: 'bold', fontSize: '18px' }}>
              <span>Total</span>
              <span>₹{order.totalAmountMinorUnits != null ? (order.totalAmountMinorUnits / 100).toFixed(2) : (order.totalAmount ?? order.total ?? 0).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
