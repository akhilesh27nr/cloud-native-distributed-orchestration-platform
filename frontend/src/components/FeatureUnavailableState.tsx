import { Box, Typography } from '@mui/material';
import { Construction } from 'lucide-react';

interface Props {
  title: string;
  description: string;
}

export function FeatureUnavailableState({ title, description }: Props) {
  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      p: 4, 
      textAlign: 'center',
      border: '1px dashed',
      borderColor: 'divider',
      borderRadius: 2,
      bgcolor: 'rgba(255,255,255,0.02)'
    }}>
      <Construction size={48} color="rgba(255,255,255,0.2)" style={{ marginBottom: 16 }} />
      <Typography variant="h6" color="text.secondary" gutterBottom>{title}</Typography>
      <Typography variant="body2" color="text.disabled" sx={{ maxWidth: 400 }}>{description}</Typography>
    </Box>
  );
}
