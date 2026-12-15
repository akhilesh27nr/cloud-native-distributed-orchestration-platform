import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { ApiErrorState } from '../ui/ApiErrorState';
import { Box } from '@mui/material';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class RouteErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in route component:', error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      
      return (
        <Box sx={{ p: 4, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ApiErrorState 
            title="Something went wrong"
            message={this.state.error?.message || 'An unexpected error occurred while rendering this page.'}
            onRetry={this.handleRetry}
          />
        </Box>
      );
    }

    return this.props.children;
  }
}
