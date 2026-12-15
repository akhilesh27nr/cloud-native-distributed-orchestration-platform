import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../../api/notifications';
import { Bell, Check, Trash2, AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import { Box, Popover, Badge, IconButton } from '@mui/material';

export function NotificationDropdown() {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => fetchNotifications(0, 10),
    refetchInterval: 10000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleOpen = (event: React.MouseEvent<HTMLButtonElement>) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const notifications = data?.items || [];
  const unreadCount = data?.unreadCount || 0;

  return (
    <>
      <IconButton onClick={handleOpen} size="small" className="text-slate-400 hover:text-slate-200">
        <Badge badgeContent={unreadCount} color="error">
          <Bell size={20} />
        </Badge>
      </IconButton>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{
          '& .MuiPopover-paper': {
            backgroundColor: '#1e293b',
            color: '#f1f5f9',
            width: 350,
            border: '1px solid #334155'
          }
        }}
      >
        <div className="flex flex-col max-h-[400px]">
          <div className="flex justify-between items-center p-3 border-b border-slate-700 bg-slate-900">
            <h3 className="font-semibold text-slate-200">Notifications</h3>
            {unreadCount > 0 && (
              <button 
                onClick={() => markAllAsReadMutation.mutate()}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                <Check size={14} /> Mark all read
              </button>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-slate-500">
                No notifications
              </div>
            ) : (
              <div className="flex flex-col">
                {notifications.map((notif) => (
                  <div key={notif.id} className={`p-3 border-b border-slate-700 flex gap-3 hover:bg-slate-800 ${!notif.read ? 'bg-slate-800/50' : 'opacity-70'}`}>
                    <div className="mt-1">
                      {notif.priority === 'CRITICAL' || notif.priority === 'HIGH' ? (
                        <AlertTriangle size={18} className="text-rose-500" />
                      ) : notif.priority === 'MEDIUM' ? (
                        <ShieldAlert size={18} className="text-amber-500" />
                      ) : (
                        <Info size={18} className="text-blue-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h4 className="font-semibold text-sm text-slate-200">{notif.title}</h4>
                        <span className="text-[10px] text-slate-500">{new Date(notif.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{notif.message}</p>
                    </div>
                    {!notif.read && (
                      <button 
                        onClick={() => markAsReadMutation.mutate(notif.id)}
                        className="text-slate-500 hover:text-emerald-400 transition-colors"
                        title="Mark as read"
                      >
                        <Check size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Popover>
    </>
  );
}
