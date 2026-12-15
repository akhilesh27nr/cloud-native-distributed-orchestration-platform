import { createTheme } from '@mui/material/styles';

const baseTheme = {
  spacing: 8,
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em' },
    h2: { fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.01em' },
    h3: { fontSize: '1.25rem', fontWeight: 600 },
    h4: { fontSize: '1.125rem', fontWeight: 600 },
    h5: { fontSize: '1rem', fontWeight: 600 },
    h6: { fontSize: '0.875rem', fontWeight: 600 },
    body1: { fontSize: '0.875rem' },
    body2: { fontSize: '0.8125rem' },
    subtitle1: { fontSize: '0.875rem', fontWeight: 500 },
    subtitle2: { fontSize: '0.8125rem', fontWeight: 500 },
    button: { textTransform: 'none' as const, fontWeight: 500 },
  },
  shape: {
    borderRadius: 8,
  },
};

export const darkTheme = createTheme({
  ...baseTheme,
  palette: {
    mode: 'dark',
    primary: {
      main: '#0ea5e9', // Matches tailwind sky-500
    },
    secondary: {
      main: '#8b5cf6', // Matches tailwind violet-500
    },
    background: {
      default: '#0a0e1a',
      paper: 'rgba(16, 22, 42, 0.85)',
    },
    success: {
      main: '#10b981', // emerald-500
    },
    error: {
      main: '#f43f5e', // rose-500
    },
    warning: {
      main: '#f59e0b', // amber-500
    },
    info: {
      main: '#3b82f6', // blue-500
    },
    divider: 'rgba(255, 255, 255, 0.08)',
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'var(--bg-panel)',
          backdropFilter: 'blur(10px)',
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.3)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'var(--bg-primary)',
          borderRight: '1px solid var(--border-subtle)',
        },
      },
    },
  },
});

export const lightTheme = createTheme({
  ...baseTheme,
  palette: {
    mode: 'light',
    primary: {
      main: '#0284c7', // sky-600
    },
    secondary: {
      main: '#7c3aed', // violet-600
    },
    background: {
      default: '#f8fafc',
      paper: 'rgba(255, 255, 255, 0.85)',
    },
    success: {
      main: '#059669', // emerald-600
    },
    error: {
      main: '#e11d48', // rose-600
    },
    warning: {
      main: '#d97706', // amber-600
    },
    info: {
      main: '#2563eb', // blue-600
    },
    divider: 'rgba(0, 0, 0, 0.08)',
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'var(--bg-primary)',
          borderRight: '1px solid var(--border-subtle)',
        },
      },
    },
  },
});
