import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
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
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  });
} else {
  if (isDevelopment) {
    console.log('Service Worker registration skipped - development mode');
  } else if (isElectron) {
    console.log('Service Worker registration skipped - running in Electron');
  } else {
    console.log('Service Worker registration skipped - not supported');
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
