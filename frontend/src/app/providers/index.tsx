import React, { type ReactNode } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAppStore } from '../../hooks/useAppStore';
import { darkTheme, lightTheme } from '../theme/theme';
import { GlobalEventsProvider } from './GlobalEventsProvider';
import { AuthProvider } from './AuthProvider';
import { GlobalNotification } from '../../components/layout/GlobalNotification';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // Too disruptive for live operations console
      retry: 1, // Only retry once by default
      staleTime: 5000, // Data is fresh for 5 seconds
    },
  },
});

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const themeMode = useAppStore((state) => state.themeMode);
  
  const theme = themeMode === 'dark' ? darkTheme : lightTheme;

  React.useEffect(() => {
    document.body.classList.remove('theme-light', 'theme-dark');
    document.body.classList.add(`theme-${themeMode}`);
  }, [themeMode]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        {/* CssBaseline kickstart an elegant, consistent, and simple baseline to build upon. */}
        <CssBaseline />
        <AuthProvider>
          <GlobalEventsProvider>
            {children}
            <GlobalNotification />
          </GlobalEventsProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
