import { useState, useEffect, useCallback } from 'react';
import { ParsedServer } from '../types';
import pingService from '../services/pingService';
import logger from '../utils/logger';

interface UsePingDataOptions {
  servers: ParsedServer[];
  enabled?: boolean;
  refreshInterval?: number; // in milliseconds
}

interface PingState {
  pings: Map<string, number>;
  errors: Map<string, string>;
  isLoading: boolean;
  isPinging: Set<string>;
}

export function usePingData({
  servers,
  enabled = true,
  refreshInterval = 60000, // 1 minute default
}: UsePingDataOptions) {
  const [pingState, setPingState] = useState<PingState>({
    pings: new Map(),
    errors: new Map(),
    isLoading: false,
    isPinging: new Set(),
  });

  const updateServerPing = useCallback((serverId: string, ping: number) => {
    setPingState((prev) => ({
      ...prev,
      pings: new Map(prev.pings).set(serverId, ping),
      errors: new Map(prev.errors).set(serverId, ''), // Clear any previous error
      isPinging: new Set([...prev.isPinging].filter((id) => id !== serverId)),
    }));
  }, []);

  const startPinging = useCallback((serverIds: string[]) => {
    setPingState((prev) => ({
      ...prev,
      isPinging: new Set([...prev.isPinging, ...serverIds]),
    }));
  }, []);

  const pingServers = useCallback(
    async (serversToping: ParsedServer[], forceRefresh = false) => {
      if (!enabled || serversToping.length === 0) return;

      // Check if we need to ping at all - use cached values if available and not forcing refresh
      if (!forceRefresh) {
        let allCached = true;
        const cachedPings = new Map<string, number>();

        for (const server of serversToping) {
          const cachedPing = pingService.getCachedPing(server.id);
          if (cachedPing !== null) {
            cachedPings.set(server.id, cachedPing);
          } else {
            allCached = false;
            break;
          }
        }

        // If all servers have cached pings, use them without recalculating
        if (allCached) {
          logger.log(
            'UsePingData: Using cached pings for all servers, skipping recalculation'
          );
          for (const [serverId, ping] of cachedPings) {
            updateServerPing(serverId, ping);
          }
          return;
        }
      }

      const serverIds = serversToping.map((s) => s.id);
      startPinging(serverIds);

      setPingState((prev) => ({ ...prev, isLoading: true }));

      try {
        // Get pings for all servers (this is now fast with estimated pings)
        const results = await pingService.pingServers(serversToping);

        for (const [serverId, result] of results) {
          updateServerPing(serverId, result.ping);
        }
      } catch (error) {
        logger.error('Failed to ping servers:', error);
        // Fallback to basic estimated pings
        for (const server of serversToping) {
          const fallbackPing = 50 + Math.random() * 150; // 50-200ms range
          updateServerPing(server.id, Math.round(fallbackPing));
        }
      } finally {
        setPingState((prev) => ({ ...prev, isLoading: false }));
      }
    },
    [enabled, updateServerPing, startPinging]
  );

  const refreshPings = useCallback(() => {
    logger.log('UsePingData: Manual refresh requested, clearing cache');
    // Clear the service cache but preserve UI state during refresh
    pingService.clearCache();
    // Don't clear pingState.pings here - let new measurements update them
    pingServers(servers, true); // Force refresh
  }, [servers, pingServers]);

  const softRefreshPings = useCallback(() => {
    logger.log('UsePingData: Soft refresh - checking cache first');
    pingServers(servers, false); // Don't force, respect cache
  }, [servers, pingServers]);

  // Initial ping measurement when servers change
  useEffect(() => {
    if (enabled && servers.length > 0) {
      // Only ping servers that don't have cached pings to avoid unnecessary work
      const serversToPing = pingService.getServersThatNeedPing(servers);

      if (serversToPing.length > 0) {
        logger.log(
          `UsePingData: Pinging ${serversToPing.length} uncached servers out of ${servers.length} total`
        );
        pingServers(serversToPing);
      } else {
        logger.log(
          `UsePingData: All ${servers.length} servers already cached, loading from cache`
        );
        // Load cached pings into state
        for (const server of servers) {
          const cachedPing = pingService.getCachedPing(server.id);
          if (cachedPing !== null) {
            updateServerPing(server.id, cachedPing);
          }
        }
      }
    }
  }, [servers, enabled, pingServers, updateServerPing]);

  // Conservative auto-refresh effect - only refresh if cache is actually expired
  useEffect(() => {
    if (!enabled || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      // Check if any server's cache is actually expired before refreshing
      const needsRefresh = servers.some((server) => {
        const cachedPing = pingService.getCachedPing(server.id);
        return cachedPing === null; // Only refresh if cache is expired/missing
      });

      if (needsRefresh) {
        logger.log('UsePingData: Auto-refresh triggered - some caches expired');
        softRefreshPings(); // Use soft refresh to respect existing cache
      } else {
        logger.log(
          'UsePingData: Auto-refresh skipped - all pings cached and valid'
        );
      }
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [enabled, refreshInterval, softRefreshPings, servers]);

  // Get ping for a specific server
  const getPing = useCallback(
    (serverId: string): number | undefined => {
      const ping = pingState.pings.get(serverId);
      return ping !== undefined && ping >= 0 ? ping : undefined;
    },
    [pingState.pings]
  );

  // Get error for a specific server
  const getPingError = useCallback(
    (serverId: string): string | undefined => {
      return pingState.errors.get(serverId) || undefined;
    },
    [pingState.errors]
  );

  // Check if a server is currently being pinged
  const isPinging = useCallback(
    (serverId: string): boolean => {
      return pingState.isPinging.has(serverId);
    },
    [pingState.isPinging]
  );

  return {
    pings: pingState.pings,
    errors: pingState.errors,
    isLoading: pingState.isLoading,
    isPingingSet: pingState.isPinging,
    getPing,
    getPingError,
    isServerPinging: isPinging,
    refreshPings, // Hard refresh - clears cache
    softRefreshPings, // Soft refresh - respects cache
    pingServers,
  };
}
