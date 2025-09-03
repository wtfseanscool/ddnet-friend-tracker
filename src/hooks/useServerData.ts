import { useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '../store';
import apiService from '../services/api';
import ddnetServersService from '../services/ddnetServers';
import logger from '../utils/logger';

export function useServerData() {
  const { servers, autoRefreshEnabled, autoRefreshInterval } = useAppStore();

  // Query for server data
  const {
    data: serverData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['servers'],
    queryFn: () => apiService.getAllServers(),
    refetchInterval: autoRefreshEnabled
      ? autoRefreshInterval * 60 * 1000
      : false,
    staleTime: 30000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  });

  // Update store when server data changes
  useEffect(() => {
    if (serverData) {
      const store = useAppStore.getState();
      store.setServers(serverData);
      store.setServerStats(apiService.getServerStats());
      store.updateLastServerRefresh();
    }
  }, [serverData]); // Only depend on serverData

  // Update loading state
  useEffect(() => {
    useAppStore.getState().setServerRefreshing(isLoading);
  }, [isLoading]); // Only depend on isLoading

  const refreshServers = useCallback(async () => {
    const store = useAppStore.getState();
    try {
      store.setServerRefreshing(true);
      const freshData = await apiService.refreshServers();
      store.setServers(freshData);
      store.setServerStats(apiService.getServerStats());
      store.updateLastServerRefresh();
      return freshData;
    } catch (error) {
      logger.error('Failed to refresh servers:', error);
      throw error;
    } finally {
      store.setServerRefreshing(false);
    }
  }, []); // No dependencies needed

  const clearServerCache = useCallback(() => {
    ddnetServersService.clearCache();
  }, []);

  return {
    servers,
    isLoading,
    isError,
    error,
    refreshServers,
    clearServerCache,
    refetch,
  };
}

export function useFriendStatusUpdates() {
  const { friends } = useAppStore();

  // Query for all friend statuses - disabled since we use individual mutations for proper loading states
  const {
    data: friendStatuses,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['friend-statuses', friends.map((f) => f.username)],
    queryFn: async () => {
      const usernames = friends.map((f) => f.username);
      if (usernames.length === 0) return new Map();

      return apiService.getFriendStatuses(usernames);
    },
    refetchInterval: false, // Disabled - we use individual mutations instead
    staleTime: 30000, // 30 seconds
    enabled: false, // Disabled - we use individual mutations for proper loading states
  });

  // Update friend statuses in store
  useEffect(() => {
    if (friendStatuses) {
      const currentFriends = useAppStore.getState().friends;
      const updateFriendStatusFn = useAppStore.getState().updateFriendStatus;

      for (const [username, status] of friendStatuses) {
        const friend = currentFriends.find((f) => f.username === username);
        if (friend) {
          updateFriendStatusFn(friend.id, {
            status: status.online ? 'online' : 'offline',
            server: status.server
              ? {
                  name: status.server.name,
                  playerCount: status.server.players,
                  maxPlayers: status.server.maxPlayers,
                  gameType: status.server.gameType,
                  isKOG: status.server.name.toLowerCase().includes('kog.tw'),
                }
              : undefined,
            lastSeen: status.lastSeen ? new Date(status.lastSeen) : undefined,
          });
        }
      }
    }
  }, [friendStatuses]); // Only depend on friendStatuses

  const refreshFriendStatus = useCallback(
    async (friendId: string) => {
      const currentFriends = useAppStore.getState().friends;
      const friend = currentFriends.find((f) => f.id === friendId);
      if (!friend) return;

      try {
        useAppStore.getState().setFriendRefreshing(friendId, true);
        const status = await apiService.getFriendStatus(friend.username);

        useAppStore.getState().updateFriendStatus(friendId, {
          status: status.online ? 'online' : 'offline',
          server: status.server
            ? {
                name: status.server.name,
                playerCount: status.server.players,
                maxPlayers: status.server.maxPlayers,
                gameType: status.server.gameType,
                isKOG: status.server.name.toLowerCase().includes('kog.tw'),
              }
            : undefined,
          lastSeen: status.lastSeen ? new Date(status.lastSeen) : undefined,
        });
      } catch (error) {
        logger.error(`Failed to refresh status for ${friend.username}:`, error);
      } finally {
        useAppStore.getState().setFriendRefreshing(friendId, false);
      }
    },
    [] // Remove dependencies and use getState() instead
  );

  const refreshAllFriends = useCallback(async () => {
    const currentFriends = useAppStore.getState().friends;
    logger.log(
      '🔄 Hook refreshAllFriends called, friends count:',
      currentFriends.length
    );

    if (currentFriends.length === 0) {
      logger.log('❌ Hook: No friends to refresh');
      return;
    }

    try {
      const usernames = currentFriends.map((f) => f.username);
      logger.log('📡 Hook: Fetching statuses for usernames:', usernames);

      const statuses = await apiService.getFriendStatuses(usernames);
      logger.log('📊 Hook: Received statuses:', statuses.size, 'friends');

      for (const [username, status] of statuses) {
        const friend = currentFriends.find((f) => f.username === username);
        if (friend) {
          logger.log(
            `👤 Hook: Updating ${username} - online: ${status.online}, server: ${status.server?.name || 'none'}`
          );
          useAppStore.getState().updateFriendStatus(friend.id, {
            status: status.online ? 'online' : 'offline',
            server: status.server
              ? {
                  name: status.server.name,
                  playerCount: status.server.players,
                  maxPlayers: status.server.maxPlayers,
                  gameType: status.server.gameType,
                  isKOG: status.server.name.toLowerCase().includes('kog.tw'),
                }
              : undefined,
            lastSeen: status.lastSeen ? new Date(status.lastSeen) : undefined,
          });
        }
      }
      logger.log('✅ Hook: All friend statuses updated successfully');
    } catch (error) {
      logger.error('❌ Hook: Failed to refresh all friend statuses:', error);
      throw error; // Re-throw to trigger fallback in App.tsx
    }
  }, []); // Remove dependencies and use getState() instead

  return {
    isLoading,
    refreshFriendStatus,
    refreshAllFriends,
    refetch,
  };
}
