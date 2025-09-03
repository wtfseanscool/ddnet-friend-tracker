import React, { Component, ReactNode, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAppStore } from '../store';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ExitDialog } from './ExitDialog';
import logger from '../utils/logger';

// Error Boundary Component
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-ddnet-light dark:bg-dark-bg-primary flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-surface-primary rounded-lg shadow-lg p-6 max-w-md w-full border dark:border-dark-border-primary">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-ddnet-danger rounded-full flex items-center justify-center mr-4">
                <svg
                  className="w-6 h-6 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-dark-text-primary">
                  Something went wrong
                </h2>
                <p className="text-ddnet-gray-600 dark:text-dark-text-secondary text-sm">
                  An unexpected error occurred
                </p>
              </div>
            </div>

            <div className="bg-ddnet-gray-100 dark:bg-dark-surface-secondary rounded p-3 mb-4 border dark:border-dark-border-primary">
              <p className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary font-mono">
                {this.state.error?.message || 'Unknown error'}
              </p>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 bg-ddnet-primary text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
              >
                Reload App
              </button>
              <button
                onClick={() =>
                  this.setState({ hasError: false, error: undefined })
                }
                className="flex-1 bg-ddnet-gray-300 dark:bg-dark-surface-secondary text-ddnet-gray-700 dark:text-dark-text-primary px-4 py-2 rounded hover:bg-ddnet-gray-400 dark:hover:bg-dark-surface-hover transition-colors border dark:border-dark-border-primary"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Note: ThemeProvider is now imported from ThemeContext

// Notification System Component
const NotificationSystem: React.FC = () => {
  React.useEffect(() => {
    // Request notification permission on app start
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  return null;
};

// Exit Dialog System Component
const ExitDialogSystem: React.FC = () => {
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  const [exitDialogResolve, setExitDialogResolve] = useState<
    ((value: any) => void) | null
  >(null);
  const { exitBehavior, setExitBehavior } = useAppStore();

  const handleWindowClose = async (): Promise<{
    action: 'quit' | 'tray' | 'cancel';
    remember: boolean;
  }> => {
    if (exitBehavior === 'quit') {
      return { action: 'quit', remember: false };
    } else if (exitBehavior === 'tray') {
      return { action: 'tray', remember: false };
    } else {
      // exitBehavior === 'ask' - show dialog
      return new Promise((resolve) => {
        setExitDialogResolve(() => resolve);
        setIsExitDialogOpen(true);
      });
    }
  };

  useEffect(() => {
    // Expose the handler to the global scope so main process can call it
    (window as any).handleWindowClose = handleWindowClose;

    return () => {
      // Clean up
      delete (window as any).handleWindowClose;
    };
  }, [exitBehavior]);

  const handleExitDialogClose = (choice: {
    action: 'quit' | 'tray' | 'cancel';
    remember: boolean;
  }) => {
    setIsExitDialogOpen(false);

    // Update exit behavior if user chose to remember
    if (choice.remember && choice.action !== 'cancel') {
      setExitBehavior(choice.action);
    }

    if (exitDialogResolve) {
      exitDialogResolve(choice);
      setExitDialogResolve(null);
    }
  };

  return (
    <ExitDialog isOpen={isExitDialogOpen} onClose={handleExitDialogClose} />
  );
};

// Query Client Configuration
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      gcTime: 5 * 60 * 1000, // 5 minutes
      retry: (failureCount, error) => {
        // Don't retry on 4xx errors
        if (error instanceof Error && error.message.includes('4')) {
          return false;
        }
        return failureCount < 3;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: 1,
    },
  },
});

// Main AppShell Component
interface AppShellProps {
  children: ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ children }) => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <NotificationSystem />
          <ExitDialogSystem />
          <div className="min-h-screen bg-ddnet-light dark:bg-dark-bg-primary transition-colors duration-200">
            <div className="flex flex-col h-screen">{children}</div>
          </div>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default AppShell;
