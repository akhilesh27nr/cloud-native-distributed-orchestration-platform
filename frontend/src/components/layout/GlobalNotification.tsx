import React from 'react';
import { Snackbar, Alert, Stack } from '@mui/material';
import { useNotificationStore } from '../../hooks/useNotificationStore';

export const GlobalNotification: React.FC = () => {
  const { notifications, removeNotification } = useNotificationStore();

  return (
    <Stack spacing={2} sx={{ position: 'fixed', bottom: 24, left: 24, zIndex: 9999 }}>
      {notifications.map((notification) => (
        <Snackbar
          key={notification.id}
          open={true}
          autoHideDuration={5000}
          onClose={() => removeNotification(notification.id)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          sx={{ position: 'relative', transform: 'none', bottom: 'auto', left: 'auto', right: 'auto', top: 'auto' }}
        >
          <Alert
            onClose={() => removeNotification(notification.id)}
            severity={notification.type}
            variant="filled"
            sx={{ width: '100%', boxShadow: 3 }}
          >
            {notification.message}
          </Alert>
        </Snackbar>
      ))}
    </Stack>
  );
};
