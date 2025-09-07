import { useState, useMemo, useEffect, useRef } from 'react';
import { Dialog } from '@headlessui/react';
import {
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ServerIcon,
  HeartIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartIconSolid } from '@heroicons/react/24/solid';
import { useServerData } from '../hooks/useServerData';
import { usePingData } from '../hooks/usePingData';
import { ParsedServer } from '../types';
import geographicPingService from '../services/geographicPingService';
import logger from '../utils/logger';
import { PlayerListModal } from './PlayerListModal';
import { useAppStore } from '../store';

interface ServerBrowserProps {
  onClose?: () => void;
  highlightServer?: string; // Server ID to highlight and scroll to (more specific than name)
  isEmbedded?: boolean; // Whether this is embedded in dashboard or modal
  onFilteredCountChange?: (filtered: number, total: number) => void; // Callback for count updates
  onHighlightCleared?: () => void; // Callback when highlight should be cleared
}

type SortColumn = 'name' | 'type' | 'map' | 'players' | 'ping';
type SortDirection = 'asc' | 'desc';

export function ServerBrowser({
  onClose,
  highlightServer,
  isEmbedded = false,
  onFilteredCountChange,
  onHighlightCleared,
}: ServerBrowserProps) {
  const { servers, isLoading, refreshServers } = useServerData();
  const { friends } = useAppStore();
  const serverListRef = useRef<HTMLDivElement>(null);

  // State variables
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedGameType, setSelectedGameType] = useState<string>('all');
  const [showKOGOnly, setShowKOGOnly] = useState(() => {
    // Load from localStorage, default to true for first time
    const saved = localStorage.getItem('ddnet-server-browser-kog-filter');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [sortColumn, setSortColumn] = useState<SortColumn>('players');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedServer, setSelectedServer] = useState<ParsedServer | null>(
    null
  );

  // Load favorites from localStorage on mount
  useEffect(() => {
    const savedFavorites = localStorage.getItem('ddnet-server-favorites');
    if (savedFavorites) {
      try {
        const favoriteIds = JSON.parse(savedFavorites);
        setFavorites(new Set(favoriteIds));
      } catch (error) {
        logger.warn('Failed to load favorites from localStorage:', error);
      }
    }
  }, []);

  // Save favorites to localStorage when they change
  useEffect(() => {
    localStorage.setItem(
      'ddnet-server-favorites',
      JSON.stringify([...favorites])
    );
  }, [favorites]);

  // Save KOG filter state to localStorage when it changes
  useEffect(() => {
    localStorage.setItem(
      'ddnet-server-browser-kog-filter',
      JSON.stringify(showKOGOnly)
    );
  }, [showKOGOnly]);

  // Debounce search query to improve performance
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Scroll to and highlight target server
  useEffect(() => {
    if (highlightServer && servers.length > 0 && serverListRef.current) {
      // Use multiple attempts with increasing delays to ensure the element is rendered
      let attempts = 0;
      const maxAttempts = 10;

      const tryScroll = () => {
        attempts++;

        // First, let's see if we can find the server by ID
        let targetElement = document.querySelector(
          `[data-server-id="${highlightServer}"]`
        );

        // If not found by ID, try by name (fallback for when server name is passed instead of ID)
        if (!targetElement) {
          targetElement = document.querySelector(
            `[data-server-name="${highlightServer}"]`
          );
        }

        if (targetElement && serverListRef.current) {
          const container = serverListRef.current;
          const element = targetElement as HTMLElement;

          // Get the element's position relative to the container
          const containerRect = container.getBoundingClientRect();
          const elementRect = element.getBoundingClientRect();

          // Calculate the scroll position to center the element
          const elementTop =
            elementRect.top - containerRect.top + container.scrollTop;
          const containerHeight = container.clientHeight;
          const elementHeight = elementRect.height;

          // Center the element in the container
          const targetScrollTop =
            elementTop - containerHeight / 2 + elementHeight / 2;

          // Ensure we don't scroll beyond the container bounds
          const maxScrollTop = container.scrollHeight - containerHeight;
          const finalScrollTop = Math.max(
            0,
            Math.min(targetScrollTop, maxScrollTop)
          );

          // Use smooth scrolling
          container.scrollTo({
            top: finalScrollTop,
            behavior: 'smooth',
          });

          logger.info('Scrolled to highlighted server:', {
            highlightServer,
            element: targetElement,
            attempt: attempts,
            method: 'container.scrollTo',
            elementTop,
            containerHeight,
            targetScrollTop,
            finalScrollTop,
          });
        } else if (attempts < maxAttempts) {
          // Try again after a short delay
          setTimeout(tryScroll, 300); // Fixed delay
        } else {
          const allServerIds = Array.from(
            document.querySelectorAll('[data-server-id]')
          ).map((el) => el.getAttribute('data-server-id'));
          const allServerNames = Array.from(
            document.querySelectorAll('[data-server-name]')
          ).map((el) => el.getAttribute('data-server-name'));

          logger.warn(
            'Could not find highlighted server element after all attempts:',
            {
              highlightServer,
              searchedById: `[data-server-id="${highlightServer}"]`,
              searchedByName: `[data-server-name="${highlightServer}"]`,
              availableServerIds: allServerIds.slice(0, 10), // More for debugging
              availableServerNames: allServerNames.slice(0, 10), // More for debugging
              totalServers: allServerIds.length,
              attempts: attempts,
            }
          );
        }
      };

      // Start the first attempt after a longer delay to ensure DOM is ready
      const timer = setTimeout(tryScroll, 500);
      return () => clearTimeout(timer);
    }
  }, [highlightServer, servers]);

  const gameTypes = useMemo(() => {
    const types = new Set(servers.map((s) => s.gameType));
    return Array.from(types).sort();
  }, [servers]);

  // Check if highlighted server would be filtered out by current filters
  const isHighlightedServerFiltered = useMemo(() => {
    if (!highlightServer) return false;

    // Try to find server by ID first, then by name
    let targetServer = servers.find((s) => s.id === highlightServer);
    if (!targetServer) {
      targetServer = servers.find((s) => s.name === highlightServer);
    }
    if (!targetServer) return false;

    // Check each filter condition
    // Search filter
    if (debouncedSearchQuery) {
      const query = debouncedSearchQuery.toLowerCase();
      const matchesSearch =
        targetServer.name.toLowerCase().includes(query) ||
        targetServer.gameType.toLowerCase().includes(query) ||
        targetServer.mapName.toLowerCase().includes(query);
      if (!matchesSearch) return true;
    }

    // Game type filter
    if (
      selectedGameType !== 'all' &&
      targetServer.gameType !== selectedGameType
    ) {
      return true;
    }

    // KOG filter
    if (showKOGOnly && !targetServer.isKOG) {
      return true;
    }

    // Favorites filter
    if (showFavoritesOnly && !favorites.has(targetServer.id)) {
      return true;
    }

    return false;
  }, [
    highlightServer,
    servers,
    debouncedSearchQuery,
    selectedGameType,
    showKOGOnly,
    showFavoritesOnly,
    favorites,
  ]);

  const filteredServers = useMemo(() => {
    // Start with a copy of the servers array to avoid mutating the original
    let filtered = [...servers];

    // Only disable filters if the highlighted server would be filtered out
    const shouldDisableFilters = highlightServer && isHighlightedServerFiltered;

    if (!shouldDisableFilters) {
      // Filter by search query (using debounced query)
      if (debouncedSearchQuery) {
        const query = debouncedSearchQuery.toLowerCase();
        filtered = filtered.filter(
          (server) =>
            server.name.toLowerCase().includes(query) ||
            server.gameType.toLowerCase().includes(query) ||
            server.mapName.toLowerCase().includes(query)
        );
      }

      // Filter by game type
      if (selectedGameType !== 'all') {
        filtered = filtered.filter(
          (server) => server.gameType === selectedGameType
        );
      }

      // Filter by KOG
      if (showKOGOnly) {
        filtered = filtered.filter((server) => server.isKOG);
      }

      // Filter by favorites
      if (showFavoritesOnly) {
        filtered = filtered.filter((server) => favorites.has(server.id));
      }
    }

    return filtered;
  }, [
    servers,
    debouncedSearchQuery,
    selectedGameType,
    showKOGOnly,
    showFavoritesOnly,
    favorites,
    highlightServer,
    isHighlightedServerFiltered,
  ]);

  // Notify parent component of filtered count changes (for dashboard header)
  const prevCountRef = useRef({ filtered: 0, total: 0 });
  const callbackTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (isEmbedded && onFilteredCountChange) {
      const filteredCount = filteredServers.length;
      const totalCount = servers.length;

      // Only trigger callback if counts actually changed
      if (
        prevCountRef.current.filtered !== filteredCount ||
        prevCountRef.current.total !== totalCount
      ) {
        // Clear existing timeout
        if (callbackTimeoutRef.current) {
          clearTimeout(callbackTimeoutRef.current);
        }

        // Debounce the callback to prevent excessive updates
        callbackTimeoutRef.current = setTimeout(() => {
          prevCountRef.current = { filtered: filteredCount, total: totalCount };
          onFilteredCountChange(filteredCount, totalCount);
        }, 50); // 50ms debounce
      }
    }

    return () => {
      if (callbackTimeoutRef.current) {
        clearTimeout(callbackTimeoutRef.current);
      }
    };
  }, [
    filteredServers.length,
    servers.length,
    isEmbedded,
    onFilteredCountChange,
  ]);

  // PERFORMANCE OPTIMIZATION: Only ping visible (filtered) servers
  // This dramatically improves initial load time by avoiding unnecessary ping calculations
  // for hundreds of servers that users can't see. Ping data is cached so switching
  // between filters is still fast.
  const {
    getPing,
    isServerPinging,
    refreshPings,
    isLoading: isPingLoading,
  } = usePingData({
    servers: filteredServers, // Only ping filtered servers for performance
    enabled: true,
    refreshInterval: 60000, // Keep 1 minute for auto-refresh, but it will be smart about cache
  });

  // Sort filtered servers
  const sortedFilteredServers = useMemo(() => {
    const sorted = [...filteredServers];

    sorted.sort((a, b) => {
      let comparison = 0;

      switch (sortColumn) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'type':
          comparison = a.gameType.localeCompare(b.gameType);
          break;
        case 'map':
          comparison = a.mapName.localeCompare(b.mapName);
          break;
        case 'players':
          comparison = a.playerCount - b.playerCount;
          break;
        case 'ping':
          const aPing = getPing(a.id) ?? 9999; // Use high value for unknown pings
          const bPing = getPing(b.id) ?? 9999;
          comparison = aPing - bPing;
          break;
        default:
          return 0;
      }

      return sortDirection === 'desc' ? -comparison : comparison;
    });

    return sorted;
  }, [
    filteredServers,
    sortColumn,
    sortDirection,
    getPing, // Add getPing to dependencies so sorting updates when pings change
  ]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }

    // If user is sorting by ping, only refresh if we don't have ping data for the visible servers
    if (column === 'ping') {
      const serversWithoutPing = filteredServers.filter((server) => {
        const ping = getPing(server.id);
        return ping === undefined;
      });

      if (serversWithoutPing.length > 0) {
        logger.log(
          `User sorting by ping, refreshing ${serversWithoutPing.length} servers without ping data`
        );
        refreshPings(); // Only refresh if we're missing ping data
      } else {
        logger.log(
          'User sorting by ping, all servers already have ping data - no refresh needed'
        );
      }
    }

    // Clear highlight when user manually changes sorting
    if (highlightServer && onHighlightCleared) {
      onHighlightCleared();
    }
  };

  const toggleFavorite = (serverId: string) => {
    const newFavorites = new Set(favorites);
    if (newFavorites.has(serverId)) {
      newFavorites.delete(serverId);
    } else {
      newFavorites.add(serverId);
    }
    setFavorites(newFavorites);
  };

  // Check if any friends are in a server
  const getFriendsInServer = (server: ParsedServer): string[] => {
    const friendUsernames = friends.map((f) => f.username.toLowerCase());
    return server.connectedPlayers.filter((playerName) =>
      friendUsernames.includes(playerName.toLowerCase())
    );
  };

  const handleServerClick = (server: ParsedServer) => {
    setSelectedServer(server);
    // Clear highlight when user opens a server
    if (highlightServer && onHighlightCleared) {
      onHighlightCleared();
    }
  };

  const handleRefresh = async () => {
    try {
      await refreshServers();
      refreshPings(); // Also refresh ping measurements
    } catch (error) {
      logger.error('Failed to refresh servers:', error);
    }
  };

  // Main content component
  const ServerBrowserContent = () => (
    <div
      className={`w-full flex flex-col h-full min-h-0 ${isEmbedded ? '' : 'bg-white dark:bg-dark-surface-primary rounded-lg shadow-xl'}`}
    >
      {/* Header - only show in modal mode */}
      {!isEmbedded && (
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border-primary">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-dark-text-primary flex items-center gap-2">
            <ServerIcon className="w-6 h-6" />
            DDNet Server Browser
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={isLoading || isPingLoading}
              className="p-2 text-gray-500 hover:text-gray-700 dark:text-dark-text-secondary dark:hover:text-dark-text-primary disabled:opacity-50"
              title="Refresh servers and ping data"
            >
              <ArrowPathIcon
                className={`w-5 h-5 ${isLoading || isPingLoading ? 'animate-spin' : ''}`}
              />
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 text-gray-500 hover:text-gray-700 dark:text-dark-text-secondary dark:hover:text-dark-text-primary"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="p-3 border-b border-gray-200 dark:border-dark-border-primary">
        {/* Show notice when filters are temporarily disabled */}
        {highlightServer && isHighlightedServerFiltered && (
          <div className="mb-3 p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md">
            <p className="text-sm text-blue-700 dark:text-blue-300">
              <span className="font-medium">Filters temporarily disabled</span>{' '}
              to show highlighted server:{' '}
              {servers.find((s) => s.id === highlightServer)?.name ||
                highlightServer}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-64">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search servers, maps, or game types..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                // Clear highlight when user manually changes search
                if (highlightServer && onHighlightCleared) {
                  onHighlightCleared();
                }
              }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-dark-border-primary rounded bg-white dark:bg-dark-surface-secondary text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-tertiary focus:ring-1 focus:ring-dark-accent-primary focus:border-dark-accent-primary"
            />
          </div>

          {/* Game Type Filter */}
          <select
            value={selectedGameType}
            onChange={(e) => {
              setSelectedGameType(e.target.value);
              // Clear highlight when user manually changes game type filter
              if (highlightServer && onHighlightCleared) {
                onHighlightCleared();
              }
            }}
            className="px-3 py-2 text-sm border border-gray-300 dark:border-dark-border-primary rounded bg-white dark:bg-dark-surface-secondary text-gray-900 dark:text-dark-text-primary focus:ring-1 focus:ring-dark-accent-primary"
          >
            <option value="all">All Types</option>
            {gameTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {/* KOG Filter */}
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-dark-text-secondary">
            <input
              type="checkbox"
              checked={showKOGOnly}
              onChange={(e) => {
                setShowKOGOnly(e.target.checked);
                // Clear highlight when user manually changes KOG filter
                if (highlightServer && onHighlightCleared) {
                  onHighlightCleared();
                }
              }}
              className="rounded border-gray-300 dark:border-dark-border-primary text-dark-accent-primary focus:ring-dark-accent-primary"
            />
            KOG Only
          </label>

          {/* Favorites Filter */}
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-dark-text-secondary">
            <input
              type="checkbox"
              checked={showFavoritesOnly}
              onChange={(e) => {
                setShowFavoritesOnly(e.target.checked);
                // Clear highlight when user manually changes favorites filter
                if (highlightServer && onHighlightCleared) {
                  onHighlightCleared();
                }
              }}
              className="rounded border-gray-300 dark:border-dark-border-primary text-red-600 focus:ring-red-500"
            />
            <HeartIcon className="w-4 h-4" />
            Favorites
          </label>

          {/* Server Count - only show in modal version */}
          {!isEmbedded && (
            <div className="text-sm text-gray-500 dark:text-dark-text-tertiary ml-auto">
              {sortedFilteredServers.length} of {servers.length} servers
            </div>
          )}
        </div>
      </div>

      {/* Table Header - Fixed, Full Width */}
      <div className="bg-gray-100 dark:bg-dark-surface-tertiary border-b border-gray-300 dark:border-dark-border-primary flex-shrink-0">
        <div
          className="grid grid-cols-12 gap-2 px-3 py-2 text-xs font-semibold text-gray-800 dark:text-dark-text-primary uppercase tracking-wide"
          style={{ marginRight: '8px' }}
        >
          {/* Name Column */}
          <div
            className="col-span-5 flex items-center gap-1 cursor-pointer hover:text-gray-900 dark:hover:text-dark-accent-secondary"
            onClick={() => handleSort('name')}
          >
            Name
            {sortColumn === 'name' &&
              (sortDirection === 'asc' ? (
                <ChevronUpIcon className="w-3 h-3" />
              ) : (
                <ChevronDownIcon className="w-3 h-3" />
              ))}
          </div>

          {/* Type Column */}
          <div
            className="col-span-2 flex items-center gap-1 cursor-pointer hover:text-gray-900 dark:hover:text-dark-accent-secondary"
            onClick={() => handleSort('type')}
          >
            Type
            {sortColumn === 'type' &&
              (sortDirection === 'asc' ? (
                <ChevronUpIcon className="w-3 h-3" />
              ) : (
                <ChevronDownIcon className="w-3 h-3" />
              ))}
          </div>

          {/* Map Column */}
          <div
            className="col-span-2 flex items-center gap-1 cursor-pointer hover:text-gray-900 dark:hover:text-dark-accent-secondary"
            onClick={() => handleSort('map')}
          >
            Map
            {sortColumn === 'map' &&
              (sortDirection === 'asc' ? (
                <ChevronUpIcon className="w-3 h-3" />
              ) : (
                <ChevronDownIcon className="w-3 h-3" />
              ))}
          </div>

          {/* Friends Column */}
          <div className="col-span-1 flex items-center justify-center">
            <div className="p-1 rounded">
              <UsersIcon className="w-3 h-3" />
            </div>
          </div>

          {/* Players Column */}
          <div
            className="col-span-1 flex items-center gap-1 cursor-pointer hover:text-gray-900 dark:hover:text-dark-accent-secondary justify-center"
            onClick={() => handleSort('players')}
          >
            Players
            {sortColumn === 'players' &&
              (sortDirection === 'asc' ? (
                <ChevronUpIcon className="w-3 h-3" />
              ) : (
                <ChevronDownIcon className="w-3 h-3" />
              ))}
          </div>

          {/* Ping Column */}
          <div
            className="col-span-1 flex items-center gap-1 cursor-pointer hover:text-gray-900 dark:hover:text-dark-accent-secondary justify-center"
            onClick={() => handleSort('ping')}
          >
            Ping
            {sortColumn === 'ping' &&
              (sortDirection === 'asc' ? (
                <ChevronUpIcon className="w-3 h-3" />
              ) : (
                <ChevronDownIcon className="w-3 h-3" />
              ))}
          </div>
        </div>
      </div>

      {/* Table Body - Scrollable Content */}
      <div
        ref={serverListRef}
        className="flex-1 overflow-auto scrollbar-thin min-h-0"
        style={{ minHeight: '200px', scrollBehavior: 'smooth' }}
      >
        {isLoading && servers.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <ArrowPathIcon className="w-8 h-8 animate-spin mx-auto mb-2 text-gray-400" />
              <p className="text-gray-500 dark:text-dark-text-secondary">
                Loading servers...
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-dark-border-primary">
            {sortedFilteredServers.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-dark-text-secondary">
                {searchQuery && !debouncedSearchQuery ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                    <span>Searching...</span>
                  </div>
                ) : (
                  'No servers found matching your criteria'
                )}
              </div>
            ) : (
              sortedFilteredServers.map((server) => (
                <ServerTableRow
                  key={server.id}
                  server={server}
                  isFavorite={favorites.has(server.id)}
                  onToggleFavorite={() => toggleFavorite(server.id)}
                  ping={getPing(server.id)}
                  isPinging={isServerPinging(server.id)}
                  onServerClick={handleServerClick}
                  friendsInServer={getFriendsInServer(server)}
                  isHighlighted={
                    highlightServer === server.id ||
                    highlightServer === server.name
                  }
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Return embedded or modal version
  if (isEmbedded) {
    return (
      <>
        <ServerBrowserContent />
        {/* Player List Modal */}
        {selectedServer && (
          <PlayerListModal
            server={selectedServer}
            onClose={() => setSelectedServer(null)}
          />
        )}
      </>
    );
  }

  // Modal version
  return (
    <Dialog
      open={true}
      onClose={onClose || (() => {})}
      className="relative z-50"
    >
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="w-full max-w-6xl h-5/6 mx-auto">
          <ServerBrowserContent />
        </Dialog.Panel>
      </div>

      {/* Player List Modal */}
      {selectedServer && (
        <PlayerListModal
          server={selectedServer}
          onClose={() => setSelectedServer(null)}
        />
      )}
    </Dialog>
  );
}

interface ServerTableRowProps {
  server: ParsedServer;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  ping?: number;
  isPinging: boolean;
  onServerClick: (server: ParsedServer) => void;
  friendsInServer: string[];
  isHighlighted?: boolean;
}

function ServerTableRow({
  server,
  isFavorite,
  onToggleFavorite,
  ping,
  isPinging,
  onServerClick,
  friendsInServer,
  isHighlighted = false,
}: ServerTableRowProps) {
  // Use a ref to store the last known ping value to preserve it during refresh
  const lastKnownPingRef = useRef<number | undefined>(ping);

  // Update the last known ping when we get a new value
  if (ping !== undefined) {
    lastKnownPingRef.current = ping;
  }
  const getLocationFlag = (server: ParsedServer) => {
    // Use the same region detection logic as ping calculation for accurate flags
    const region = geographicPingService.getRegionFromServerName(server.name);

    // Map regions to appropriate flags
    const regionFlags: Record<string, string> = {
      usa: '🇺🇸', // USA
      eu: '🇪🇺', // Europe
      as: '🌏', // Asia
      sa: '🇧🇷', // South America (use Brazil flag as representative)
      au: '🇦🇺', // Australia/Oceania
      af: '🌍', // Africa
    };

    // Try to get more specific country flags from server name
    const name = server.name.toLowerCase();

    // Specific country detection for better flags
    if (name.includes('bra') || name.includes('brazil')) return '🇧🇷';
    if (name.includes('arg') || name.includes('argentina')) return '🇦🇷';
    if (name.includes('chl') || name.includes('chile')) return '🇨🇱';
    if (name.includes('ger') || name.includes('germany')) return '🇩🇪';
    if (name.includes('fra') || name.includes('france')) return '🇫🇷';
    if (name.includes('pol') || name.includes('poland')) return '🇵🇱';
    if (name.includes('rus') || name.includes('russia')) return '🇷🇺';
    if (name.includes('tur') || name.includes('turkey')) return '🇹🇷';
    if (name.includes('sgp') || name.includes('singapore')) return '🇸🇬';
    if (name.includes('chn') || name.includes('china')) return '🇨🇳';
    if (name.includes('jpn') || name.includes('japan')) return '🇯🇵';
    if (name.includes('kor') || name.includes('korea')) return '🇰🇷';
    if (name.includes('ind') || name.includes('india')) return '🇮🇳';
    if (name.includes('bahrain')) return '🇧🇭';
    if (name.includes('usa') || name.includes('america')) return '🇺🇸';
    if (name.includes('can') || name.includes('canada')) return '🇨🇦';
    if (name.includes('aus') || name.includes('australia')) return '🇦🇺';

    // Fall back to region flag
    return regionFlags[region] || '🌐';
  };

  const getGameTypeColor = (gameType: string) => {
    const type = gameType.toLowerCase();
    if (type.includes('gores')) return 'text-cyan-600 dark:text-cyan-400';
    if (type.includes('ddrace')) return 'text-green-600 dark:text-green-400';
    if (type.includes('test')) return 'text-orange-600 dark:text-orange-400';
    if (type.includes('fun')) return 'text-purple-600 dark:text-purple-400';
    return 'text-blue-600 dark:text-blue-400';
  };

  const getPlayerCountColor = (current: number, max: number) => {
    const ratio = current / max;
    if (ratio > 0.8) return 'text-red-600 dark:text-red-400';
    if (ratio > 0.5) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  const getPingColor = (ping: number) => {
    if (ping < 50) return 'text-green-600 dark:text-green-400';
    if (ping < 100) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  // Use real ping data or show loading state
  // Preserve previous ping value during refresh, only show dots for never-measured servers
  const displayPing = (() => {
    if (ping !== undefined) return ping.toString();
    if (lastKnownPingRef.current !== undefined)
      return lastKnownPingRef.current.toString();
    if (isPinging) return '...';
    return '-'; // Show dash for unmeasured servers (more clean than dots)
  })();

  const pingValue = ping ?? lastKnownPingRef.current ?? 9999; // Use high value for sorting when ping is unknown

  return (
    <div
      className={`grid grid-cols-12 gap-2 px-3 py-1.5 text-sm transition-colors border-b border-gray-100 dark:border-dark-border-primary cursor-pointer ${
        isHighlighted
          ? 'bg-dark-accent-primary/20 border-dark-accent-primary hover:bg-dark-accent-primary/30'
          : 'hover:bg-blue-50 dark:hover:bg-dark-surface-hover'
      }`}
      style={{ pointerEvents: 'auto' }}
      onClick={() => onServerClick(server)}
      title="Click to view players in this server"
      data-server-id={server.id}
      data-server-name={server.name}
    >
      {/* Name Column */}
      <div className="col-span-5 flex items-center gap-2 min-w-0">
        <span className="text-base">{getLocationFlag(server)}</span>
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <span className="text-gray-900 dark:text-dark-text-primary truncate font-medium">
            {server.name}
          </span>
          {server.isKOG && (
            <span className="px-1.5 py-0.5 text-xs font-medium bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded">
              KOG
            </span>
          )}
          {server.isPassworded && (
            <span className="text-red-500" title="Password protected">
              🔒
            </span>
          )}
          {server.requiresLogin && (
            <span className="text-blue-500" title="Requires login">
              👤
            </span>
          )}
        </div>
      </div>

      {/* Type Column */}
      <div className="col-span-2 flex items-center">
        <span className={`font-medium ${getGameTypeColor(server.gameType)}`}>
          {server.gameType}
        </span>
      </div>

      {/* Map Column */}
      <div className="col-span-2 flex items-center">
        <span className="text-gray-700 dark:text-dark-text-secondary truncate">
          {server.mapName}
        </span>
      </div>

      {/* Friends Column */}
      <div className="col-span-1 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className="p-1 rounded hover:bg-gray-200 dark:hover:bg-dark-surface-hover transition-colors"
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            {isFavorite ? (
              <HeartIconSolid className="w-3 h-3 text-red-500" />
            ) : (
              <HeartIcon className="w-3 h-3 text-gray-400 hover:text-red-500" />
            )}
          </button>
          {friendsInServer.length > 0 && (
            <div
              className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-white dark:border-dark-surface-primary"
              title={`Friends online: ${friendsInServer.join(', ')}`}
            />
          )}
        </div>
      </div>

      {/* Players Column */}
      <div className="col-span-1 flex items-center justify-center">
        <span
          className={`font-medium ${getPlayerCountColor(server.playerCount, server.maxPlayers)}`}
        >
          {server.playerCount}/{server.maxPlayers}
        </span>
      </div>

      {/* Ping Column */}
      <div className="col-span-1 flex items-center justify-center">
        <span
          className={`font-medium ${
            isPinging &&
            ping === undefined &&
            lastKnownPingRef.current === undefined
              ? 'text-gray-400 dark:text-gray-500'
              : getPingColor(pingValue)
          }`}
          title={
            isPinging &&
            ping === undefined &&
            lastKnownPingRef.current === undefined
              ? 'Measuring ping...'
              : ping !== undefined
                ? `${ping}ms`
                : lastKnownPingRef.current !== undefined
                  ? `${lastKnownPingRef.current}ms (refreshing...)`
                  : 'Ping measurement in progress'
          }
        >
          {displayPing}
        </span>
      </div>
    </div>
  );
}
