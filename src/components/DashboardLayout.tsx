import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store';
import { useServerData } from '../hooks/useServerData';
import { usePingData } from '../hooks/usePingData';
import FriendListContainer from './FriendListContainer';
import { ServerBrowser } from './ServerBrowser';
import { ActivityTimelinePanel } from './ActivityTimelinePanel';
import { CreateFolderModal } from './CreateFolderModal';
import { FriendManagementSection } from './FriendManagementSection';
import FriendManagementBar from './FriendManagementBar';
import { TrashIcon } from '@heroicons/react/24/outline';

interface DashboardLayoutProps {
  onRefreshFriend: (friendId: string) => Promise<void>;
  onRefreshFolder: (folderId: string) => Promise<void>;
  onNotificationSettings: (friendId: string) => void;
  onFolderNotificationSettings: (folderId: string) => void;
  handleMoveToFolder: (friendId: string, folderId: string | undefined) => void;
  onRefreshAll: () => Promise<void>;
  isRefreshing: boolean;
  isDesktopLayout?: boolean;
  showServerBrowser?: boolean;
  showActivityTimeline?: boolean;
  onToggleServerBrowser?: () => void;
  onToggleActivityTimeline?: () => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  onRefreshFriend,
  onRefreshFolder,
  onNotificationSettings,
  onFolderNotificationSettings,
  handleMoveToFolder,
  onRefreshAll,
  isRefreshing,
  isDesktopLayout: propIsDesktopLayout,
  showServerBrowser: propShowServerBrowser = true,
  showActivityTimeline: propShowActivityTimeline = true,
  onToggleServerBrowser,
  onToggleActivityTimeline,
}) => {
  // Use props if provided, otherwise fall back to local state for backward compatibility
  const [localIsDesktopLayout, setLocalIsDesktopLayout] = useState(false);
  const [localShowServerBrowser, setLocalShowServerBrowser] = useState(true);
  const [localShowActivityTimeline, setLocalShowActivityTimeline] =
    useState(true);

  const isDesktopLayout = propIsDesktopLayout ?? localIsDesktopLayout;
  const showServerBrowser = propShowServerBrowser ?? localShowServerBrowser;
  const showActivityTimeline =
    propShowActivityTimeline ?? localShowActivityTimeline;
  const [highlightServerName, setHighlightServerName] = useState<
    string | undefined
  >();
  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,
    y: 0,
  });
  const [serverCount, setServerCount] = useState({ filtered: 0, total: 0 });

  const {
    servers,
    refreshServers,
    isLoading: isRefreshingServers,
  } = useServerData();

  // Use ping data for loading state
  const { isLoading: isPingLoading, refreshPings } = usePingData({
    servers: servers,
    enabled: true,
    refreshInterval: 60000,
  });
  const {
    activeContextMenu,
    setActiveContextMenu,
    isCreateFolderModalOpen,
    setCreateFolderModalOpen,
    activityEvents,
    clearAllActivityEvents,
  } = useAppStore();

  // Responsive breakpoint detection (only if not provided via props)
  useEffect(() => {
    if (propIsDesktopLayout !== undefined) return; // Skip if controlled by parent

    const checkScreenSize = () => {
      setLocalIsDesktopLayout(window.innerWidth >= 1440); // Ultra-wide threshold
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, [propIsDesktopLayout]);

  // Listen for server highlight requests from friends list
  useEffect(() => {
    const handleHighlightServer = (event: CustomEvent) => {
      const { serverName, serverId } = event.detail;

      if (isDesktopLayout) {
        if (showServerBrowser) {
          // Server browser panel is visible - highlight in embedded browser
          // Try to find the actual server by name to get proper ID
          const actualServer = servers.find((s) => s.name === serverName);
          const targetServerId = actualServer ? actualServer.id : serverId;

          // Set highlight server ID - persist until user action
          setHighlightServerName(targetServerId);
        } else {
          // Server browser panel is hidden - open modal instead
          // Try to find the actual server by name to get proper ID
          const actualServer = servers.find((s) => s.name === serverName);
          const targetServerId = actualServer ? actualServer.id : serverId;

          // Emit event back to FriendListContainer to open modal
          const modalEvent = new CustomEvent('openServerBrowserModal', {
            detail: { serverName, serverId: targetServerId },
          });
          window.dispatchEvent(modalEvent);
        }
      }
    };

    window.addEventListener(
      'highlightServerInDashboard',
      handleHighlightServer as EventListener
    );
    return () => {
      window.removeEventListener(
        'highlightServerInDashboard',
        handleHighlightServer as EventListener
      );
    };
  }, [isDesktopLayout, showServerBrowser, servers]);

  // Handle context menu for creating folders
  const handleEmptyAreaContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuPosition({ x: e.clientX, y: e.clientY });
    setActiveContextMenu('empty-area');
  };

  const handleCreateFolder = () => {
    setActiveContextMenu(null);
    setCreateFolderModalOpen(true);
  };

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!activeContextMenu) return;

      const target = event.target as Element;
      const contextMenus = document.querySelectorAll('[data-context-menu]');
      const isInsideContextMenu = Array.from(contextMenus).some((menu) =>
        menu.contains(target)
      );

      if (!isInsideContextMenu) {
        setActiveContextMenu(null);
      }
    };

    if (activeContextMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeContextMenu, setActiveContextMenu]);

  // Mobile/tablet layout - use existing single column
  if (!isDesktopLayout) {
    return (
      <FriendListContainer
        onRefreshFriend={onRefreshFriend}
        onRefreshFolder={onRefreshFolder}
        onNotificationSettings={onNotificationSettings}
        onFolderNotificationSettings={onFolderNotificationSettings}
        handleMoveToFolder={handleMoveToFolder}
        isRefreshing={isRefreshing}
      />
    );
  }

  // Desktop dashboard layout
  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      {/* Friend Management Bar for Desktop */}
      <FriendManagementBar
        isRefreshing={isRefreshing}
        showServerBrowser={showServerBrowser}
        showActivityTimeline={showActivityTimeline}
        onToggleServerBrowser={
          onToggleServerBrowser ||
          (() => setLocalShowServerBrowser(!localShowServerBrowser))
        }
        onToggleActivityTimeline={
          onToggleActivityTimeline ||
          (() => setLocalShowActivityTimeline(!localShowActivityTimeline))
        }
      />

      {/* Dashboard Grid Layout */}
      <div className="flex-1 grid grid-cols-12 gap-4 p-4 min-h-0">
        {/* Left Section: Friends List */}
        <div
          className={`${!showServerBrowser && !showActivityTimeline ? 'col-span-12' : 'col-span-4'} min-h-0`}
        >
          <div className="h-full bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg overflow-hidden">
            <div className="h-full flex flex-col min-h-0">
              <div className="px-4 py-3 border-b border-ddnet-gray-200 dark:border-dark-border-primary flex-shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-white">
                    Friends
                  </h2>
                </div>
                {/* Friend Management Section - moved from FriendManagementBar */}
                <FriendManagementSection
                  isRefreshing={isRefreshing}
                  onRefreshAll={onRefreshAll}
                />
              </div>
              <div
                className="flex-1 min-h-0 overflow-hidden"
                onContextMenu={handleEmptyAreaContextMenu}
              >
                <FriendListContainer
                  onRefreshFriend={onRefreshFriend}
                  onRefreshFolder={onRefreshFolder}
                  onNotificationSettings={onNotificationSettings}
                  onFolderNotificationSettings={onFolderNotificationSettings}
                  handleMoveToFolder={handleMoveToFolder}
                  isRefreshing={isRefreshing}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Section: Server Browser */}
        {showServerBrowser && (
          <div
            className={`${showActivityTimeline ? 'col-span-5' : 'col-span-8'} min-h-0`}
          >
            <div className="h-full bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg overflow-hidden">
              <div className="h-full flex flex-col min-h-0">
                <div className="px-4 py-3 border-b border-ddnet-gray-200 dark:border-dark-border-primary flex items-center justify-between flex-shrink-0">
                  <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-white">
                    Server Browser
                    {serverCount.total > 0 && (
                      <span className="ml-2 text-sm font-normal text-ddnet-gray-500 dark:text-dark-text-secondary">
                        ({serverCount.filtered}/{serverCount.total})
                      </span>
                    )}
                  </h2>
                  <button
                    onClick={async () => {
                      try {
                        await refreshServers();
                        refreshPings(); // Also refresh ping measurements
                      } catch (error) {
                        console.error('Failed to refresh servers:', error);
                      }
                    }}
                    disabled={isRefreshingServers || isPingLoading}
                    className="p-2 rounded-md text-ddnet-gray-500 hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Refresh servers and ping data"
                  >
                    <svg
                      className={`w-4 h-4 ${isRefreshingServers || isPingLoading ? 'animate-spin' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <ServerBrowser
                    isEmbedded={true}
                    onClose={() => {
                      if (onToggleServerBrowser) {
                        onToggleServerBrowser();
                      } else {
                        setLocalShowServerBrowser(false);
                      }
                    }}
                    highlightServer={highlightServerName}
                    onHighlightCleared={() => setHighlightServerName(undefined)}
                    onFilteredCountChange={(filtered, total) =>
                      setServerCount({ filtered, total })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Right: Activity Timeline */}
        {showActivityTimeline && (
          <div
            className={`${showServerBrowser ? 'col-span-3' : 'col-span-8'} min-h-0`}
          >
            <div className="h-full bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg overflow-hidden">
              <div className="h-full flex flex-col min-h-0">
                <div className="px-4 py-3 border-b border-ddnet-gray-200 dark:border-dark-border-primary flex items-center justify-between flex-shrink-0">
                  <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-white">
                    Activity
                  </h2>
                  {activityEvents.length > 0 && (
                    <button
                      onClick={clearAllActivityEvents}
                      className="flex items-center space-x-1 px-2 py-1 text-xs text-ddnet-gray-500 hover:text-ddnet-danger dark:text-dark-text-tertiary dark:hover:text-ddnet-danger transition-colors rounded hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover"
                      title="Clear all activities"
                    >
                      <TrashIcon className="w-3 h-3" />
                      <span>Clear All</span>
                    </button>
                  )}
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <ActivityTimelinePanel />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Context Menu - Rendered at dashboard level to avoid clipping */}
      {activeContextMenu === 'empty-area' && (
        <div
          data-context-menu
          className="fixed z-50 bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg shadow-lg py-1 min-w-[160px]"
          style={{
            left: contextMenuPosition.x,
            top: contextMenuPosition.y,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleCreateFolder}
            className="w-full text-left px-3 py-2 text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center"
          >
            <svg
              className="w-4 h-4 mr-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
            </svg>
            Create Folder
          </button>
        </div>
      )}

      {/* Create Folder Modal - Rendered at dashboard level */}
      <CreateFolderModal
        isOpen={isCreateFolderModalOpen}
        onClose={() => setCreateFolderModalOpen(false)}
      />
    </div>
  );
};
