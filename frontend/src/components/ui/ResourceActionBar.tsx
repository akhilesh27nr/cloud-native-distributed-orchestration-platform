import { Box } from '@mui/material';

export interface ResourceActionBarProps {
  children: React.ReactNode;
}

export function ResourceActionBar({ children }: ResourceActionBarProps) {
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      {children}
    </Box>
  );
}
