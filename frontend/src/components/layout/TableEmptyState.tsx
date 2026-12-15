import React from 'react';
import { Box, Typography } from '@mui/material';
import { Inbox } from 'lucide-react';

interface TableEmptyStateProps {
  icon?: React.ElementType;
  title?: string;
  message?: string;
}

export const TableEmptyState: React.FC<TableEmptyStateProps> = ({
  icon: Icon = Inbox,
  title,
  message = 'No records found.',
}) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, opacity: 0.6 }}>
    <Icon size={48} style={{ marginBottom: '16px' }} />
    {title && <Typography variant="h6" color="text.primary" gutterBottom>{title}</Typography>}
    <Typography variant="body1" color="text.secondary">{message}</Typography>
  </Box>
);
