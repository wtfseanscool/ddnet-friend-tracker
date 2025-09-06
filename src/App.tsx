import { useState, useEffect, useCallback, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import AppShell from './components/AppShell';
import FriendManagementBar from './components/FriendManagementBar';

import StatusBar from './components/StatusBar';
import { DashboardLayout } from './components/DashboardLayout';
import { NotificationSettingsModal } from './components/NotificationSettingsModal';
import { FolderNotificationSettingsModal } from './components/FolderNotificationSettingsModal';
import { useAppStore } from './store';
import apiService from './services/api';
import notificationService from './services/notifications';
import backgroundService from './services/backgroundService';
import { NotificationSettings } from './types';
import { useServerData, useFriendStatusUpdates } from './hooks/useServerData';
import { useBackgroundRefresh } from './hooks/useBackgroundRefresh';
import { VersionManager } from './utils/versionManager';
import logger from './utils/logger';

function App() {
  const [errors, setErrors] = useState<string[]>([]);
  const [lastRefresh, setLastRefresh] = useState<Date>();
  const [isDesktopLayout, setIsDesktopLayout] = useState(false);
  const [showServerBrowser, setShowServerBrowser] = useState(true);
  const [showActivityTimeline, setShowActivityTimeline] = useState(true);
  const hasInitialRefreshRef = useRef(false);
  const isInitialRefreshRef = useRef(false);

  // Initialize server data and friend status updates
  const { isLoading: isLoadingServers } = useServerData();
  const { isLoading: isLoadingFriends } = useFriendStatusUpdates();

  // Initialize background refresh functionality
  useBackgroundRefresh();

  // Responsive breakpoint detection
  useEffect(() => {
    const checkScreenSize = () => {
      setIsDesktopLayout(window.innerWidth >= 1440); // Ultra-wide threshold
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Initialize services on app start
  useEffect(() => {
    // Cache busting - check for version updates
    const versionUpdated = VersionManager.checkAndUpdateVersion();

    if (versionUpdated) {
      logger.log(
        `App: Updated to version ${VersionManager.getCurrentVersion()}, cleared old cache`
      );
    }

    // Initialize background service (only in PWA web mode, not Electron)
    if (backgroundService.isBackgroundServiceEnabled()) {
      logger.log('App: Background service enabled for PWA web mode');
    } else {
      logger.log(
        'App: Background service disabled - running in Electron or service workers not supported'
      );
    }

    // Request notification permission if supported
    if (notificationService.isSupported()) {
      notificationService.requestPermission().catch((error) => {
        logger.warn('Failed to request notification permission:', error);
      });
    }
  }, []);

  const {
    friends,
    folders,
    autoRefreshEnabled,
    autoRefreshInterval,
    updateFriendStatus,
    setFriendRefreshing,
    setFolderRefreshing,
    refreshingFriends,
    refreshingFolders,
    notificationSettingsModalFriendId,
    setNotificationSettingsModalFriendId,
    folderNotificationSettingsModalFolderId,
    setFolderNotificationSettingsModalFolderId,
  } = useAppStore();

  // Helper function to get effective notification settings for a friend
  const getEffectiveNotificationSettings = (
    friend: any
  ): NotificationSettings => {
    if (friend.folderId) {
      const folder = folders.find((f) => f.id === friend.folderId);
      if (folder?.overrideIndividualNotifications) {
        return folder.notificationSettings;
      }
    }
    return friend.notificationSettings;
  };

  // Refresh individual friend
  const refreshFriendMutation = useMutation({
    mutationFn: async (friendId: string) => {
      const friend = friends.find((f) => f.id === friendId);
      if (!friend) throw new Error('Friend not found');

      // Set refreshing state
      setFriendRefreshing(friendId, true);

      try {
        const data = await apiService.getFriendStatus(friend.username);

        const wasOffline =
          friend.status === 'offline' || friend.status === 'unknown';
        const wasOnline = friend.status === 'online';
        const isNowOnline = data.online;
        const isNowOffline = !data.online;
        const serverChanged = friend.server?.name !== data.server?.name;

        // Create updated friend object for notifications
        const updatedFriend = {
          ...friend,
          status: data.online ? ('online' as const) : ('offline' as const),
          server: data.server
            ? {
                name: data.server.name,
                playerCount: data.server.players,
                maxPlayers: data.server.maxPlayers,
                gameType: data.server.gameType,
                isKOG:
                  data.server.gameType.toLowerCase().includes('kog') ||
                  data.server.name.toLowerCase().includes('kog'),
              }
            : undefined,
          lastSeen: data.lastSeen ? new Date(data.lastSeen) : undefined,
        };

        // Update friend status in store
        updateFriendStatus(friend.id, {
          status: updatedFriend.status,
          server: updatedFriend.server,
          lastSeen: updatedFriend.lastSeen,
        });

        // Handle notifications based on status changes using effective settings (skip during initial refresh)
        logger.log(
          `🔔 Notification check for ${friend.username}: isInitialRefresh=${isInitialRefreshRef.current}, wasOffline=${wasOffline}, isNowOnline=${isNowOnline}`
        );

        if (!isInitialRefreshRef.current) {
          const effectiveSettings = getEffectiveNotificationSettings(friend);
          const friendWithEffectiveSettings = {
            ...updatedFriend,
            notificationSettings: effectiveSettings,
          };

          if (wasOffline && isNowOnline) {
            // Friend came online
            logger.log(`📢 Sending online notification for ${friend.username}`);
            notificationService.showFriendOnlineNotification(
              friendWithEffectiveSettings
            );
          } else if (wasOnline && isNowOffline) {
            // Friend went offline
            logger.log(
              `📢 Sending offline notification for ${friend.username}`
            );
            notificationService.showFriendOfflineNotification(
              friendWithEffectiveSettings
            );
          } else if (serverChanged && friend.server && data.server) {
            // Friend changed servers (while staying online)
            logger.log(
              `📢 Sending server change notification for ${friend.username}`
            );
            notificationService.showServerChangeNotification(
              friendWithEffectiveSettings,
              friend.server.name,
              data.server.name
            );
          }
        } else {
          logger.log(
            `🚫 Suppressing notification for ${friend.username} during initial refresh`
          );
        }

        return data;
      } finally {
        // Clear refreshing state
        setFriendRefreshing(friendId, false);
      }
    },
    onError: (error, friendId) => {
      const friend = friends.find((f) => f.id === friendId);
      const errorMessage = `${friend?.username || 'Unknown'}: ${error.message}`;
      setErrors((prev) => [...prev.slice(-4), errorMessage]); // Keep last 5 errors
      updateFriendStatus(friendId, { status: 'unknown' });
      // Clear refreshing state on error (handled in finally block)
    },
  });

  const refreshAllFriends = useCallback(async () => {
    const currentFriends = useAppStore.getState().friends;
    logger.log(
      '🔄 Refresh All Friends called, friends count:',
      currentFriends.length
    );

    if (currentFriends.length === 0) {
      return;
    }

    // Update last refresh time for "Refresh All" operations
    setLastRefresh(new Date());

    // Start all friend refreshes using individual mutations (same as folder refresh)
    currentFriends.forEach((friend) => {
      refreshFriendMutation.mutate(friend.id);
    });

    // Wait for all friends to finish refreshing (same logic as folder refresh)
    const checkRefreshComplete = () => {
      return new Promise<void>((resolve) => {
        const checkInterval = setInterval(() => {
          const { refreshingFriends } = useAppStore.getState();
          const stillRefreshing = currentFriends.some((friend) =>
            refreshingFriends.has(friend.id)
          );

          if (!stillRefreshing) {
            clearInterval(checkInterval);
            resolve();
          }
        }, 100); // Check every 100ms
      });
    };

    try {
      await checkRefreshComplete();
      logger.log('✅ Refresh All completed successfully');
    } catch (error) {
      logger.error('❌ Failed to refresh all friends:', error);
    }
  }, [refreshFriendMutation]); // Only depend on the mutation

  // Initial refresh of all friends when app starts (using individual mutations for proper loading states)
  useEffect(() => {
    // Use ref to prevent double execution in React StrictMode
    if (friends.length > 0 && !hasInitialRefreshRef.current) {
      logger.log('🚀 Initial refresh of all friends on app start');
      hasInitialRefreshRef.current = true;
      isInitialRefreshRef.current = true;

      // Use the same approach as manual refresh all - individual mutations
      friends.forEach((friend) => {
        refreshFriendMutation.mutate(friend.id);
      });

      // Clear initial refresh flag after a delay to allow all mutations to complete
      setTimeout(() => {
        isInitialRefreshRef.current = false;
      }, 5000); // 5 seconds should be enough for initial refresh
    }
  }, [friends.length, refreshFriendMutation]); // Only depend on what we actually need

  // Auto-refresh functionality
  useEffect(() => {
    if (!autoRefreshEnabled || friends.length === 0) return;

    const interval = setInterval(
      async () => {
        const currentFriends = useAppStore.getState().friends;
        if (currentFriends.length === 0) return;

        logger.log('🔄 Auto-refresh triggered');

        // Use the same method as manual refresh all (individual mutations)
        try {
          await refreshAllFriends();
        } catch (error) {
          logger.error('Auto-refresh failed:', error);
        }
      },
      autoRefreshInterval * 60 * 1000
    );

    return () => clearInterval(interval);
  }, [
    autoRefreshEnabled,
    autoRefreshInterval,
    friends.length,
    refreshAllFriends,
  ]);

  const refreshFriend = async (friendId: string) => {
    // Individual friend refresh - don't update lastRefresh timestamp
    refreshFriendMutation.mutate(friendId);
  };

  const refreshFolder = async (folderId: string) => {
    const folderFriends = friends.filter((f) => f.folderId === folderId);

    if (folderFriends.length === 0) return;

    // Set folder refreshing state
    setFolderRefreshing(folderId, true);

    // Start all friend refreshes
    folderFriends.forEach((friend) => {
      refreshFriendMutation.mutate(friend.id);
    });

    // Wait for all friends in this folder to finish refreshing
    const checkRefreshComplete = () => {
      return new Promise<void>((resolve) => {
        const checkInterval = setInterval(() => {
          const { refreshingFriends } = useAppStore.getState();
          const stillRefreshing = folderFriends.some((friend) =>
            refreshingFriends.has(friend.id)
          );

          if (!stillRefreshing) {
            clearInterval(checkInterval);
            resolve();
          }
        }, 100); // Check every 100ms
      });
    };

    try {
      await checkRefreshComplete();
    } finally {
      // Clear folder refreshing state
      setFolderRefreshing(folderId, false);
    }
  };

  const handleNotificationSettings = (friendId: string) => {
    setNotificationSettingsModalFriendId(friendId);
  };

  const handleFolderNotificationSettings = (folderId: string) => {
    setFolderNotificationSettingsModalFolderId(folderId);
  };

  const handleMoveToFolder = (
    friendId: string,
    folderId: string | undefined
  ) => {
    const { moveFriend } = useAppStore.getState();
    moveFriend(friendId, folderId);
  };

  const clearErrors = () => {
    setErrors([]);
  };

  const isRefreshing =
    refreshingFriends.size > 0 ||
    refreshingFolders.size > 0 ||
    isLoadingServers ||
    isLoadingFriends;

  return (
    <AppShell>
      <div className="flex flex-col h-screen">
        {/* Header - only show for mobile/tablet layouts */}
        {!isDesktopLayout && (
          <FriendManagementBar isRefreshing={isRefreshing} />
        )}

        {/* Main Content */}
        <DashboardLayout
          onRefreshFriend={refreshFriend}
          onRefreshFolder={refreshFolder}
          onNotificationSettings={handleNotificationSettings}
          onFolderNotificationSettings={handleFolderNotificationSettings}
          handleMoveToFolder={handleMoveToFolder}
          onRefreshAll={refreshAllFriends}
          isRefreshing={isRefreshing}
          isDesktopLayout={isDesktopLayout}
          showServerBrowser={showServerBrowser}
          showActivityTimeline={showActivityTimeline}
          onToggleServerBrowser={() => setShowServerBrowser(!showServerBrowser)}
          onToggleActivityTimeline={() =>
            setShowActivityTimeline(!showActivityTimeline)
          }
        />

        {/* Footer */}
        <StatusBar
          lastRefresh={lastRefresh}
          isRefreshing={isRefreshing}
          errors={errors}
          onClearErrors={clearErrors}
        />
      </div>

      {/* Notification Settings Modals */}
      {notificationSettingsModalFriendId && (
        <NotificationSettingsModal
          isOpen={!!notificationSettingsModalFriendId}
          onClose={() => setNotificationSettingsModalFriendId(null)}
          friendId={notificationSettingsModalFriendId}
        />
      )}

      {folderNotificationSettingsModalFolderId && (
        <FolderNotificationSettingsModal
          isOpen={!!folderNotificationSettingsModalFolderId}
          onClose={() => setFolderNotificationSettingsModalFolderId(null)}
          folderId={folderNotificationSettingsModalFolderId}
        />
      )}
    </AppShell>
  );
}

export default App;
