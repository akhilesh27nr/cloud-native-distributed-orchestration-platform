import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Bell, Smartphone, Mail, AlertTriangle } from 'lucide-react';

interface NotificationPreference {
  notificationType: string;
  enabled: boolean;
  channel: string;
}

export const NotificationPreferences: React.FC = () => {
  const { isAuthenticated, sessionId } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const defaultTypes = [
    { type: 'ORDER_CREATED', label: 'Order Created', desc: 'When your order is successfully placed' },
    { type: 'PAYMENT_CONFIRMED', label: 'Payment Confirmed', desc: 'When payment is successful' },
    { type: 'ORDER_PROCESSING', label: 'Order Processing', desc: 'When your order begins processing' },
    { type: 'PACKED', label: 'Order Packed', desc: 'When your order is packed and ready' },
    { type: 'DISPATCHED', label: 'Order Dispatched', desc: 'When your order leaves our facility' },
    { type: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', desc: 'When your order is out for delivery' },
    { type: 'DELIVERED', label: 'Order Delivered', desc: 'When your order reaches you' },
    { type: 'SECURITY_ALERT', label: 'Security Alerts', desc: 'Critical alerts about your account security', critical: true },
  ];

  useEffect(() => {
    if (!isAuthenticated) return;
    
    fetch('http://localhost:3001/api/v1/notifications/preferences', {
      headers: { 'X-Session-ID': sessionId || '' }
    })
    .then(res => res.json())
    .then(data => {
      setPreferences(data || []);
      setLoading(false);
    })
    .catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, [isAuthenticated, sessionId]);

  const handleToggle = async (type: string, currentEnabled: boolean) => {
    // Prevent toggling critical alerts
    if (type.startsWith('SECURITY_')) return;

    try {
      const res = await fetch('http://localhost:3001/api/v1/notifications/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId || ''
        },
        body: JSON.stringify({
          notificationType: type,
          enabled: !currentEnabled,
          channel: 'IN_APP'
        })
      });

      if (res.ok) {
        setPreferences(prev => {
          const exists = prev.find(p => p.notificationType === type);
          if (exists) {
            return prev.map(p => p.notificationType === type ? { ...p, enabled: !currentEnabled } : p);
          } else {
            return [...prev, { notificationType: type, enabled: !currentEnabled, channel: 'IN_APP' }];
          }
        });
        setMessage('Preferences updated successfully');
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setMessage('Failed to update preferences');
    }
  };

  const getPrefState = (type: string, isCritical: boolean) => {
    if (isCritical) return true; // Always enabled
    const pref = preferences.find(p => p.notificationType === type);
    return pref ? pref.enabled : true; // Default to true if not set
  };

  if (loading) return <div className="container" style={{ padding: '40px 0' }}>Loading preferences...</div>;

  return (
    <div className="container" style={{ padding: '40px 0', maxWidth: '800px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '30px' }}>
        <Bell size={32} color="var(--primary-color)" />
        <h1 style={{ margin: 0 }}>Notification Preferences</h1>
      </div>
      
      {message && (
        <div style={{ padding: '15px', background: message.includes('Failed') ? '#ffebee' : '#e8f5e9', color: message.includes('Failed') ? '#c62828' : '#2e7d32', borderRadius: '8px', marginBottom: '20px' }}>
          {message}
        </div>
      )}

      <div style={{ background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border)', overflow: 'hidden' }}>
        <div style={{ padding: '20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
          <h3 style={{ margin: 0 }}>Manage Alerts</h3>
          <p style={{ margin: '5px 0 0', color: 'var(--text-secondary)', fontSize: '14px' }}>Choose which notifications you want to receive in-app.</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {defaultTypes.map((item, idx) => {
            const enabled = getPrefState(item.type, item.critical || false);
            return (
              <div key={item.type} style={{ padding: '20px', borderBottom: idx < defaultTypes.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{item.label}</div>
                    {item.critical && <span style={{ background: '#ffebee', color: '#c62828', fontSize: '11px', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>Required</span>}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>{item.desc}</div>
                </div>
                
                <div 
                  onClick={() => handleToggle(item.type, enabled)}
                  style={{
                    width: '50px',
                    height: '26px',
                    borderRadius: '13px',
                    background: enabled ? 'var(--primary-color)' : 'var(--border)',
                    position: 'relative',
                    cursor: item.critical ? 'not-allowed' : 'pointer',
                    opacity: item.critical ? 0.6 : 1,
                    transition: 'all 0.3s'
                  }}
                >
                  <div style={{
                    width: '22px',
                    height: '22px',
                    background: 'white',
                    borderRadius: '50%',
                    position: 'absolute',
                    top: '2px',
                    left: enabled ? '26px' : '2px',
                    transition: 'all 0.3s',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
