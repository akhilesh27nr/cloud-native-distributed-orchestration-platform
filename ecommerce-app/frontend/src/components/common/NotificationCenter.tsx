import React, { useState, useEffect, useRef } from 'react';
import { Bell, X, Check, Clock, AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

interface Notification {
  id: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  type: string;
  read: boolean;
  createdAt: string;
  relatedResourceType?: string;
  relatedResourceId?: string;
}

export const NotificationCenter: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { isAuthenticated, sessionId } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) return;

    const fetchNotifications = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/v1/notifications`, {
          headers: { 'X-Session-ID': sessionId || '' }
        });
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.items || []);
          setUnreadCount(data.unreadCount || 0);
        }
      } catch (err) {
        console.error('Failed to fetch notifications', err);
      }
    };

    fetchNotifications();

    const eventSource = new EventSource(`${BACKEND_URL}/api/v1/notifications/stream?sessionId=${encodeURIComponent(sessionId || '')}`);

    // Listen for notification events
    const handleNotification = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (!data || !data.notificationId) return;
        const newNotif: Notification = {
          id: data.notificationId,
          title: data.title,
          message: data.message,
          severity: data.severity,
          type: data.eventType,
          read: false,
          createdAt: data.createdAt,
        };
        setNotifications(prev => [newNotif, ...prev]);
        setUnreadCount(prev => prev + 1);
      } catch (err) {}
    };

    eventSource.onmessage = handleNotification;
    eventSource.addEventListener('NOTIFICATION_CREATED', handleNotification);
    eventSource.addEventListener('NOTIFICATION_UPDATED', handleNotification);

    // Assuming events come as specific types starting with NOTIFICATION_
    // Since EventSource doesn't wildcard listen easily without a custom wrapper,
    // if backend sends them as generic 'message' or specifically named, we need to handle it.
    // If backend names them NOTIFICATION_..., we have to add listeners for each or change backend to use 'notification' as event name.
    // Let's assume we can also parse generic messages or we'll fetch on heartbeat
    
    // Fallback: poll every 30s just in case SSE drops
    const interval = setInterval(fetchNotifications, 30000);

    return () => {
      eventSource.close();
      clearInterval(interval);
    };
  }, [isAuthenticated, sessionId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await fetch(`${BACKEND_URL}/api/v1/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { 'X-Session-ID': sessionId || '' }
      });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/v1/notifications/read-all`, {
        method: 'POST',
        headers: { 'X-Session-ID': sessionId || '' }
      });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const getIcon = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return <AlertTriangle size={18} color="red" />;
      case 'WARNING': return <AlertTriangle size={18} color="orange" />;
      default: return <Info size={18} color="blue" />;
    }
  };

  const handleClick = (notif: Notification) => {
    markAsRead(notif.id);
    if (notif.relatedResourceType === 'ORDER' && notif.relatedResourceId) {
      navigate(`/account/orders/${notif.relatedResourceId}`);
      setIsOpen(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="notification-center" ref={menuRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <button 
        className="header-action-btn" 
        onClick={() => setIsOpen(!isOpen)}
        style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}
      >
        <Bell size={24} />
        {unreadCount > 0 && (
          <span style={{ position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', borderRadius: '50%', padding: '2px 6px', fontSize: '12px', fontWeight: 'bold' }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        <span>Notifications</span>
      </button>

      {isOpen && (
        <div className="notifications-dropdown" style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          width: '350px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
          zIndex: 1000,
          marginTop: '10px',
          maxHeight: '400px',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{ padding: '15px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>Notifications</h3>
            {unreadCount > 0 && (
              <button onClick={markAllAsRead} style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontSize: '12px' }}>
                Mark all as read
              </button>
            )}
          </div>
          
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Bell size={40} style={{ opacity: 0.2, margin: '0 auto 10px' }} />
                <p>No new notifications</p>
              </div>
            ) : (
              notifications.map(notif => (
                <div 
                  key={notif.id} 
                  onClick={() => handleClick(notif)}
                  style={{ 
                    padding: '15px', 
                    borderBottom: '1px solid var(--border)', 
                    background: notif.read ? 'transparent' : 'rgba(0,0,0,0.02)',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: '10px'
                  }}
                >
                  <div style={{ marginTop: '2px' }}>{getIcon(notif.severity)}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: notif.read ? 'normal' : 'bold', marginBottom: '4px', fontSize: '14px' }}>{notif.title}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>{notif.message}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} /> {new Date(notif.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {!notif.read && (
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-color)', alignSelf: 'center' }} />
                  )}
                </div>
              ))
            )}
          </div>
          
          <div style={{ padding: '10px', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
            <button onClick={() => { setIsOpen(false); navigate('/account/preferences'); }} style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontSize: '13px' }}>
              Notification Preferences
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
