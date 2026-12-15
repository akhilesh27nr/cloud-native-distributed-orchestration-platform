import React from 'react';
import { 
  Dialog, DialogTitle, DialogContent, 
  DialogContentText, DialogActions, Button, CircularProgress
} from '@mui/material';
import { AlertTriangle } from 'lucide-react';

interface ConfirmationDialogProps {
  open: boolean;
  title?: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  isProcessing?: boolean;
  isDestructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  open,
  title = 'Confirm Action',
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isProcessing = false,
  isDestructive = false,
  onConfirm,
  onClose
}) => {
  return (
    <Dialog 
      open={open} 
      onClose={isProcessing ? undefined : onClose}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'var(--bg-panel)',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.5)',
          }
        }
      }}
    >
      <DialogTitle id="confirm-dialog-title" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color: isDestructive ? 'error.main' : 'text.primary' }}>
        {isDestructive && <AlertTriangle size={20} />}
        {title}
      </DialogTitle>
      
      <DialogContent>
        <DialogContentText id="confirm-dialog-description" sx={{ color: 'text.secondary' }}>
          {description}
        </DialogContentText>
      </DialogContent>
      
      <DialogActions sx={{ p: 2.5, pt: 1 }}>
        <Button 
          onClick={onClose} 
          disabled={isProcessing}
          sx={{ color: 'text.secondary' }}
        >
          {cancelText}
        </Button>
        <Button 
          onClick={onConfirm} 
          color={isDestructive ? 'error' : 'primary'} 
          variant="contained"
          disabled={isProcessing}
          startIcon={isProcessing ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{ minWidth: 100 }}
        >
          {isProcessing ? 'Processing...' : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
