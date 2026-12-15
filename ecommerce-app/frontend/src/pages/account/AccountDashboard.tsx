import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Link, Outlet, useLocation } from 'react-router-dom';
import { Order } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { handleProductImageError, resolveProductImage } from '../../utils/imageFallback';
import { OrderDetails } from './OrderDetails';
import { NotificationPreferences } from './NotificationPreferences';
import { WishlistSection } from './WishlistSection';
import { MapPin, Trash2, User } from 'lucide-react';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

const FRIENDLY_ORDER_STATUS: Record<string, string> = {
  ORDER_CREATED: 'Order Placed',
  VALIDATING: 'Confirming Details',
  PAYMENT_PENDING: 'Confirming Payment',
  PAYMENT_PROCESSING: 'Processing Payment',
  PAYMENT_COMPLETED: 'Payment Confirmed',
  PAID: 'Payment Confirmed',
  PROCESSING: 'Processing',
  PICKING: 'Preparing Items',
  PACKING: 'Packing Order',
  PACKED: 'Packed',
  PENDING_APPROVAL: 'Final Review',
  DISPATCHED: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  FAILED: 'Unsuccessful',
  REFUNDED: 'Refunded',
};

const AccountLayout: React.FC = () => {
  const location = useLocation();
  const tabs = [
    { name: 'Profile', path: '/account/profile' },
    { name: 'My Orders', path: '/account/orders' },
    { name: 'Saved Addresses', path: '/account/addresses' },
    { name: 'Wishlist', path: '/account/wishlist' },
    { name: 'Notifications', path: '/account/preferences' },
  ];

  return (
    <div className="container" style={{ padding: '40px 20px', display: 'flex', gap: '30px' }}>
      <aside style={{ width: '250px', flexShrink: 0, borderRight: '1px solid #e2e8f0', paddingRight: '20px' }}>
        <h2>My Account</h2>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
          {tabs.map(t => {
            const active =
              location.pathname.includes(t.path) ||
              (location.pathname === '/account' && t.path === '/account/profile');
            return (
              <Link
                key={t.name}
                to={t.path}
                style={{
                  padding: '10px 15px',
                  borderRadius: '8px',
                  background: active ? '#f1f5f9' : 'transparent',
                  fontWeight: active ? 'bold' : 'normal',
                  color: active ? '#4f46e5' : '#64748b',
                }}
              >
                {t.name}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
    </div>
  );
};

const SignInPrompt: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '32px', background: '#f8fafc', maxWidth: '520px' }}>
    <User size={32} color="#4f46e5" style={{ marginBottom: '12px' }} />
    <h2 style={{ margin: '0 0 8px 0' }}>{title}</h2>
    <p style={{ color: '#64748b', marginBottom: '20px' }}>{subtitle}</p>
    <div style={{ display: 'flex', gap: '12px' }}>
      <Link to="/login?redirect=/account" className="btn-primary">Sign In</Link>
      <Link to="/register?redirect=/account" style={{ padding: '10px 18px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600 }}>Create Account</Link>
    </div>
  </div>
);

const ProfileSettings: React.FC = () => {
  const { isAuthenticated, customer, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(customer?.fullName || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (customer) {
      setFullName(customer.fullName || '');
      setPhone(customer.phone || '');
    }
  }, [customer]);

  if (!isAuthenticated || !customer) {
    return (
      <SignInPrompt
        title="Sign in to view your profile"
        subtitle="Manage your personal information, saved addresses, and order history with a ShopSphere customer account."
      />
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      await updateProfile(fullName, phone);
      setStatusMsg({ ok: true, text: 'Profile updated successfully.' });
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err.message || 'Could not update profile.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '540px' }}>
      <h2 style={{ marginBottom: '20px' }}>Profile Settings</h2>
      {statusMsg && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            marginBottom: '16px',
            background: statusMsg.ok ? '#ecfdf5' : '#fef2f2',
            color: statusMsg.ok ? '#047857' : '#dc2626',
            border: `1px solid ${statusMsg.ok ? '#a7f3d0' : '#fecaca'}`,
          }}
        >
          {statusMsg.text}
        </div>
      )}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', background: '#fff' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500 }}>Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500 }}>Email Address</label>
          <input
            type="email"
            disabled
            value={customer.email || ''}
            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#64748b', boxSizing: 'border-box' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500 }}>Phone Number</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={e => setPhone(e.target.value)}
            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
          />
        </div>
        <button type="submit" disabled={saving} className="btn-primary" style={{ padding: '12px', fontWeight: 600 }}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
};

const OrdersList: React.FC = () => {
  const { token, sessionId } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const headers: Record<string, string> = { 'X-Session-ID': sessionId };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch(`${BACKEND_URL}/api/v1/orders`, { headers })
      .then(res => res.json())
      .then(data => {
        setOrders(data.items || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch orders:', err);
        setLoading(false);
      });
  }, [token, sessionId]);

  const handleCancel = async (orderId: string) => {
    try {
      const order = orders.find(o => (o.orderId || o.id) === orderId);
      if (!order) return;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Session-ID': sessionId,
      };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${BACKEND_URL}/api/v1/orders/${orderId}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ version: order.version || 1, reason: 'Customer cancellation' }),
      });
      if (!res.ok) throw new Error('Cancel failed');
      setOrders(orders.map(o => ((o.orderId || o.id) === orderId ? { ...o, orderStatus: 'CANCELLED' } : o)));
    } catch (e) {
      console.error(e);
      alert('Failed to cancel order.');
    }
  };

  if (loading) return <div>Loading...</div>;
  if (orders.length === 0) return <div><h3>No Orders Found</h3><p>You haven't placed any orders yet.</p></div>;

  return (
    <div>
      <h2 style={{ marginBottom: '20px' }}>My Orders</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {orders.map(order => {
          const rawStatus = order.orderStatus || order.status || '';
          const friendlyStatus = FRIENDLY_ORDER_STATUS[rawStatus] || rawStatus;
          return (
            <div key={order.orderId || order.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: '15px', marginBottom: '15px' }}>
                <div>
                  <strong>Order #{order.orderNumber || order.orderId || order.id}</strong><br />
                  <span style={{ color: '#64748b', fontSize: '14px' }}>Placed on {new Date(order.createdAt || order.date || '').toLocaleDateString()}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ background: '#f1f5f9', padding: '5px 10px', borderRadius: '4px', fontSize: '13px', fontWeight: 'bold' }}>{friendlyStatus}</span><br />
                  <strong style={{ display: 'block', marginTop: '5px' }}>Total: ₹{order.totalAmountMinorUnits != null ? (order.totalAmountMinorUnits / 100).toFixed(2) : (order.totalAmount ?? order.total ?? 0).toFixed(2)}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '15px', overflowX: 'auto' }}>
                {order.items && order.items.map(item => (
                  <div key={item.productId || item.id} style={{ display: 'flex', gap: '15px', minWidth: '280px' }}>
                    <img
                      src={resolveProductImage(item.imageSnapshot || (item as any).imageUrl || item.images?.[0])}
                      alt={item.productNameSnapshot || item.name || 'Item'}
                      onError={handleProductImageError}
                      style={{ width: '80px', height: '80px', borderRadius: '8px', objectFit: 'cover' }}
                    />
                    <div>
                      <h4 style={{ margin: '0 0 5px 0', fontSize: '14px' }}>{item.productNameSnapshot || item.name}</h4>
                      <span style={{ color: '#64748b', fontSize: '14px' }}>Qty: {item.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                <Link to={`/account/orders/${order.orderId || order.id}`} className="btn-primary" style={{ background: '#f1f5f9', color: '#0f172a' }}>View Details / Track</Link>
                {['ORDER_CREATED', 'PAYMENT_PENDING', 'PAID', 'PROCESSING', 'PACKED', 'PENDING_APPROVAL'].includes(rawStatus) && (order.orderId || order.id) && (
                  <button className="btn-primary" style={{ background: '#ef4444' }} onClick={() => handleCancel((order.orderId || order.id) as string)}>Cancel Order</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SavedAddresses: React.FC = () => {
  const { isAuthenticated, token, customer } = useAuth();
  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    fullName: customer?.fullName || '',
    phone: customer?.phone || '',
    addressLine1: '',
    city: '',
    state: '',
    pinCode: '',
    label: 'Home',
    isDefault: true,
  });
  const [err, setErr] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/auth/addresses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAddresses(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  if (!isAuthenticated || !token) {
    return (
      <SignInPrompt
        title="Sign in to manage addresses"
        subtitle="Save delivery addresses for quick one-click checkout."
      />
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.message || 'Could not save address.');
      return;
    }
    setForm({ ...form, addressLine1: '', city: '', state: '', pinCode: '' });
    await loadAddresses();
  };

  const handleDelete = async (addressId: string) => {
    await fetch(`${BACKEND_URL}/api/v1/auth/addresses/${addressId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadAddresses();
  };

  return (
    <div>
      <h2 style={{ marginBottom: '20px' }}>Saved Addresses</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {loading ? (
            <p style={{ color: '#64748b' }}>Loading addresses...</p>
          ) : addresses.length === 0 ? (
            <div style={{ padding: '24px', border: '1px solid #e2e8f0', borderRadius: '12px', color: '#64748b' }}>
              No saved addresses yet. Add your first delivery address.
            </div>
          ) : (
            addresses.map(a => (
              <div key={a.addressId} style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <MapPin size={16} color="#4f46e5" />
                    <strong>{a.label}</strong>
                    {a.isDefault === 1 && (
                      <span style={{ fontSize: '11px', background: '#eef2ff', color: '#4f46e5', padding: '2px 8px', borderRadius: '99px', fontWeight: 600 }}>Default</span>
                    )}
                  </div>
                  <div style={{ fontWeight: 600 }}>{a.fullName}</div>
                  <div style={{ color: '#475569', fontSize: '14px', marginTop: '4px' }}>
                    {a.addressLine1}, {a.city}, {a.state} - {a.pinCode}
                  </div>
                  <div style={{ color: '#64748b', fontSize: '13px', marginTop: '4px' }}>Phone: {a.phone}</div>
                </div>
                <button onClick={() => handleDelete(a.addressId)} style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }} aria-label="Delete address">
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAdd} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', background: '#fff', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: '0 0 6px 0' }}>Add New Address</h3>
          {err && <div style={{ color: '#dc2626', fontSize: '13px' }}>{err}</div>}
          <input type="text" required placeholder="Full Name *" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} style={{ padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <input type="tel" required placeholder="Phone Number *" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} style={{ padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <input type="text" required placeholder="Address Line 1 *" value={form.addressLine1} onChange={e => setForm({ ...form, addressLine1: e.target.value })} style={{ padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <input type="text" required placeholder="City *" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} style={{ flex: 1, padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
            <input type="text" required placeholder="State *" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} style={{ flex: 1, padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input type="text" required placeholder="PIN Code *" value={form.pinCode} onChange={e => setForm({ ...form, pinCode: e.target.value })} style={{ flex: 1, padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
            <select value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} style={{ padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <option value="Home">Home</option>
              <option value="Work">Work</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input type="checkbox" checked={form.isDefault} onChange={e => setForm({ ...form, isDefault: e.target.checked })} /> Set as default address
          </label>
          <button type="submit" className="btn-primary" style={{ padding: '10px', fontWeight: 600 }}>Save Address</button>
        </form>
      </div>
    </div>
  );
};

export const AccountDashboard: React.FC = () => {
  return (
    <Routes>
      <Route element={<AccountLayout />}>
        <Route index element={<ProfileSettings />} />
        <Route path="profile" element={<ProfileSettings />} />
        <Route path="orders" element={<OrdersList />} />
        <Route path="orders/:id" element={<OrderDetails />} />
        <Route path="addresses" element={<SavedAddresses />} />
        <Route path="wishlist" element={<WishlistSection />} />
        <Route path="preferences" element={<NotificationPreferences />} />
      </Route>
    </Routes>
  );
};
