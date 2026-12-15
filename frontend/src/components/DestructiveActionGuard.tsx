import React, { useState } from 'react';
import { 
  Button, Dialog, DialogTitle, DialogContent, 
  DialogContentText, DialogActions, TextField 
} from '@mui/material';

interface DestructiveActionGuardProps {
  buttonText: string;
  actionDescription: string;
  onConfirm: () => void;
  color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
}

export const DestructiveActionGuard: React.FC<DestructiveActionGuardProps> = ({ 
  buttonText, 
  actionDescription, 
  onConfirm,
  color = 'error' 
}) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  
  const envName = import.meta.env.VITE_ENVIRONMENT || 'production';

  const handleOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    setInputValue('');
  };

  const handleConfirm = () => {
    if (inputValue.toLowerCase() === envName.toLowerCase()) {
      onConfirm();
      handleClose();
    }
  };

  return (
    <>
      <Button variant="contained" color={color} onClick={handleOpen}>
        {buttonText}
      </Button>
      <Dialog open={open} onClose={handleClose}>
        <DialogTitle sx={{ color: 'error.main' }}>Confirm Destructive Action</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {actionDescription}
          </DialogContentText>
          <DialogContentText sx={{ fontWeight: 'bold', mb: 1 }}>
            This action is protected. Please type the current environment name (<strong style={{ color: 'red' }}>{envName}</strong>) to confirm.
          </DialogContentText>
          <TextField
            autoFocus
            margin="dense"
            label="Environment Name"
            type="text"
            fullWidth
            variant="outlined"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            error={inputValue.length > 0 && inputValue.toLowerCase() !== envName.toLowerCase()}
            helperText={inputValue.length > 0 && inputValue.toLowerCase() !== envName.toLowerCase() ? "Does not match environment name" : ""}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button 
            onClick={handleConfirm} 
            color="error" 
            variant="contained"
            disabled={inputValue.toLowerCase() !== envName.toLowerCase()}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
