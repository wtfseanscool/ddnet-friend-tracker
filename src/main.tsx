import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import logger from './utils/logger';
import './index.css';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
    },
  },
});

// Register service worker for PWA functionality (only in production web mode, not Electron or dev)
const isElectron =
  !!(window as any).electronAPI ||
  navigator.userAgent.toLowerCase().includes('electron') ||
  !!(window as any).require;

const isDevelopment = import.meta.env.DEV;

if (!isElectron && !isDevelopment && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        logger.info('SW registered: ', registration);
      })
      .catch((registrationError) => {
        logger.error('SW registration failed: ', registrationError);
      });
  });
} else {
  if (isDevelopment) {
    logger.debug('Service Worker registration skipped - development mode');
  } else if (isElectron) {
    logger.debug('Service Worker registration skipped - running in Electron');
  } else {
    logger.debug('Service Worker registration skipped - not supported');
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
