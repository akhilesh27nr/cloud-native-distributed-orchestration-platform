import React from 'react';
import { Box, Typography } from '@mui/material';
import { Inbox, FileX, ServerOff, SearchX, type LucideIcon } from 'lucide-react';

export type EmptyStateContext = 'generic' | 'tasks' | 'workflows' | 'workers' | 'search' | 'orders';

interface EmptyStateProps {
  context?: EmptyStateContext;
  title?: string;
  message?: string;
  description?: string;
  icon?: LucideIcon;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ 
  context = 'generic',
  title,
  message,
  description,
  icon: CustomIcon
}) => {
  let Icon = Inbox;
  let defaultTitle = 'No Data Found';
  let defaultMessage = 'There are no records to display in this view.';

  switch (context) {
    case 'tasks':
      Icon = FileX;
      defaultTitle = 'No Tasks';
      defaultMessage = 'No tasks have been executed in this namespace yet.';
      break;
    case 'workflows':
      Icon = FileX;
      defaultTitle = 'No Workflows';
      defaultMessage = 'No workflow executions match the current filters.';
      break;
    case 'workers':
      Icon = ServerOff;
      defaultTitle = 'No Workers Online';
      defaultMessage = 'No active workers are connected to this namespace.';
      break;
    case 'search':
      Icon = SearchX;
      defaultTitle = 'No Results';
      defaultMessage = 'Try adjusting your search query or filters.';
      break;
    case 'orders':
      Icon = Inbox;
      defaultTitle = 'No Orders';
      defaultMessage = 'No orders have been placed in this namespace yet.';
      break;
  }

  const DisplayIcon = CustomIcon || Icon;

  return (
    <Box 
      sx={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        py: 8, 
        opacity: 0.7,
        textAlign: 'center'
      }}
      role="status"
      aria-label={`Empty State: ${title || defaultTitle}`}
    >
      <Box sx={{ mb: 2, p: 2, borderRadius: '50%', bgcolor: 'rgba(255, 255, 255, 0.05)' }}>
        <DisplayIcon size={48} className="text-slate-400" />
      </Box>
      <Typography variant="h6" color="text.primary" gutterBottom>
        {title || defaultTitle}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400 }}>
        {message || description || defaultMessage}
      </Typography>
    </Box>
  );
};
