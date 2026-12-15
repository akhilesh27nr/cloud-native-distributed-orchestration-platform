import React from 'react';
import { Button, type ButtonProps, CircularProgress } from '@mui/material';

export type SubmitButtonProps = ButtonProps & {
  isPending?: boolean;
};

export const SubmitButton: React.FC<SubmitButtonProps> = ({ isPending, children, disabled, ...props }) => {
  return (
    <Button
      type="submit"
      disabled={disabled || isPending}
      startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : props.startIcon}
      {...props}
    >
      {isPending ? 'Submitting...' : children}
    </Button>
  );
};
