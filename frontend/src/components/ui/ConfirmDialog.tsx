import { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button, CircularProgress } from '@mui/material';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  content: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  isProcessing?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  content,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isProcessing = false,
  onConfirm,
  onCancel,
  destructive = false
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={isProcessing ? undefined : onCancel}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {typeof content === 'string' ? <DialogContentText>{content}</DialogContentText> : content}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onCancel} disabled={isProcessing} color="inherit">
          {cancelText}
        </Button>
        <Button 
          onClick={onConfirm} 
          disabled={isProcessing} 
          color={destructive ? 'error' : 'primary'}
          variant="contained"
          startIcon={isProcessing ? <CircularProgress size={16} color="inherit" /> : null}
        >
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
