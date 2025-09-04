import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import backgroundService from '../services/backgroundService';
import logger from '../utils/logger';

/**
 * Hook that handles background refresh functionality
 * Integrates with Page Visibility API and service worker background sync
 * Only active in PWA web mode (not Electron)
 */
export function useBackgroundRefresh() {
  const queryClient = useQueryClient();
  const isEnabled = backgroundService.isBackgroundServiceEnabled();

  useEffect(() => {
    if (!isEnabled) {
      logger.log('useBackgroundRefresh: Disabled - not in PWA web mode');
      return;
    }

    // Listen for background refresh triggers
    const handleBackgroundRefresh = () => {
      logger.log('useBackgroundRefresh: Background refresh triggered');

      // Invalidate and refetch all queries
      queryClient.invalidateQueries();
    };

    // Listen for service worker messages about friend updates
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'FRIEND_STATUS_UPDATED') {
        logger.log(
          'useBackgroundRefresh: Friend status updated from service worker'
        );

        // Invalidate friend-related queries to trigger a refresh
        queryClient.invalidateQueries({ queryKey: ['friends'] });
        queryClient.invalidateQueries({ queryKey: ['servers'] });
      }
    };

    // Add event listeners
    window.addEventListener(
      'background-refresh-trigger',
      handleBackgroundRefresh
    );

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener(
        'message',
        handleServiceWorkerMessage
      );
    }

    // Cleanup
    return () => {
      window.removeEventListener(
        'background-refresh-trigger',
        handleBackgroundRefresh
      );

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener(
          'message',
          handleServiceWorkerMessage
        );
      }
    };
  }, [queryClient, isEnabled]);

  // Return background service utilities (only if enabled)
  return {
    isTabVisible: isEnabled ? backgroundService.isVisible() : true,
    forceBackgroundSync: isEnabled
      ? () => backgroundService.forceBackgroundSync()
      : () => {},
    lastActiveTime: isEnabled
      ? backgroundService.getLastActiveTime()
      : Date.now(),
    isBackgroundServiceEnabled: isEnabled,
  };
}
