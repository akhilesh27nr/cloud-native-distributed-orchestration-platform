import React, { type ReactNode } from 'react';
import { Box } from '@mui/material';

interface PageContainerProps {
  children: ReactNode;
}

export const PageContainer: React.FC<PageContainerProps> = ({ children }) => {
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: '100%', overflowX: 'hidden' }}>
      {children}
    </Box>
  );
};
