import React from 'react';
import { Button, type ButtonProps } from '@mui/material';
import { RefreshCw } from 'lucide-react';

export type RefreshButtonProps = ButtonProps & {
  isRefetching?: boolean;
  onRefresh: () => void;
};

export const RefreshButton: React.FC<RefreshButtonProps> = ({ isRefetching, onRefresh, ...props }) => {
  return (
    <Button
      variant="outlined"
      onClick={onRefresh}
      disabled={isRefetching || props.disabled}
      startIcon={
        <RefreshCw 
          size={16} 
          className={isRefetching ? 'animate-spin' : ''} 
        />
      }
      {...props}
    >
      {isRefetching ? 'Refreshing...' : 'Refresh'}
    </Button>
  );
};
