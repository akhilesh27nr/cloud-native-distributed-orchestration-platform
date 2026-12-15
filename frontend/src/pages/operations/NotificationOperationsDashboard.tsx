import React, { useState, useEffect } from 'react';
import { 
  Bell, CheckCircle2, AlertTriangle, Info, Clock, 
  Search, Filter, RefreshCw, Eye
} from 'lucide-react';
import { apiClient } from '../../api/client';

export const NotificationOperationsDashboard: React.FC = () => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, unread: 0 });

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/v1/notifications?size=50');
      setNotifications(data.items || []);
      setStats({
        total: data.totalItems || 0,
        unread: data.unreadCount || 0
      });
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000); // refresh every 15s
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DELIVERED': return <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">Delivered</span>;
      case 'FAILED': return <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-800">Failed</span>;
      case 'SENT': return <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">Sent</span>;
      default: return <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return <AlertTriangle className="text-red-500" size={16} />;
      case 'WARNING': return <AlertTriangle className="text-orange-500" size={16} />;
      default: return <Info className="text-blue-500" size={16} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notification Operations</h1>
          <p className="text-muted-foreground">Monitor platform notifications, alerts, and delivery statuses.</p>
        </div>
        <button onClick={loadNotifications} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-md shadow-sm hover:bg-gray-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-lg border shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Notifications</p>
              <h3 className="text-2xl font-bold mt-1">{stats.total}</h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg">
              <Bell className="text-blue-600" size={20} />
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg border shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500">Unread Alerts (Operator)</p>
              <h3 className="text-2xl font-bold mt-1 text-orange-600">{stats.unread}</h3>
            </div>
            <div className="p-2 bg-orange-50 rounded-lg">
              <AlertTriangle className="text-orange-600" size={20} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="p-4 border-b flex justify-between items-center">
          <h3 className="font-semibold">Recent Notifications</h3>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="text" placeholder="Search..." className="pl-9 pr-4 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64" />
            </div>
            <button className="flex items-center gap-2 px-3 py-2 border rounded-md text-sm hover:bg-gray-50">
              <Filter size={16} /> Filter
            </button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b text-gray-500 uppercase text-xs">
              <tr>
                <th className="px-6 py-3 font-medium">Type & Status</th>
                <th className="px-6 py-3 font-medium">Message</th>
                <th className="px-6 py-3 font-medium">Target</th>
                <th className="px-6 py-3 font-medium">Resource</th>
                <th className="px-6 py-3 font-medium">Timestamp</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading && notifications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">Loading notifications...</td>
                </tr>
              ) : notifications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">No notifications found.</td>
                </tr>
              ) : (
                notifications.map((notif) => (
                  <tr key={notif.id} className={`hover:bg-gray-50 ${!notif.read && notif.userId === 'system' ? 'bg-blue-50/30' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 font-medium">
                          {getSeverityIcon(notif.severity)}
                          <span>{notif.type}</span>
                        </div>
                        <div>{getStatusBadge(notif.status)}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{notif.title}</div>
                      <div className="text-gray-500 line-clamp-1" title={notif.message}>{notif.message}</div>
                    </td>
                    <td className="px-6 py-4">
                      {notif.userId === 'system' ? (
                        <span className="px-2 py-1 text-xs rounded bg-purple-100 text-purple-800">Operator</span>
                      ) : (
                        <span className="text-gray-600">User: {notif.userId}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {notif.relatedResourceType ? `${notif.relatedResourceType}: ${notif.relatedResourceId}` : '-'}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      <div className="flex items-center gap-1.5">
                        <Clock size={14} />
                        {new Date(notif.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="p-1 text-gray-400 hover:text-blue-600 rounded" title="View Details">
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
