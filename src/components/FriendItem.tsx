import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  BellIcon,
  BellSlashIcon,
  UsersIcon,
  MapIcon,
  ServerIcon,
} from '@heroicons/react/24/outline';
import { Friend, Server } from '../types';
import { useAppStore } from '../store';
import { displayUsername } from '../utils/textSafety';
import logger from '../utils/logger';
import { formatDistanceToNow } from 'date-fns';
import { useServerData } from '../hooks/useServerData';

interface FriendItemProps {
  friend: Friend;
  isSelected: boolean;
  isExpanded: boolean;
  isRefreshing?: boolean;
  isGlobalRefreshing?: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onRefresh: () => Promise<void>;
  onNotificationSettings: () => void;
  onMoveToFolder?: (folderId: string) => void;
  onOpenServerBrowser?: (server: Server) => void;
  onOpenPlayerList?: (server: Server) => void;
}

const FriendItem: React.FC<FriendItemProps> = ({
  friend,
  isSelected,
  isExpanded,
  isRefreshing = false,
  isGlobalRefreshing = false,
  onSelect,
  onRemove,
  onRefresh,
  onNotificationSettings,
  onMoveToFolder,
  onOpenServerBrowser,
  onOpenPlayerList,
}) => {
  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,
    y: 0,
  });
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(friend.nickname || '');
  const { activeContextMenu, setActiveContextMenu, folders, renameFriend } =
    useAppStore();

  // Get server data for live map information
  const { servers } = useServerData();

  // Helper function to get current map name from live server data
  const getCurrentMapName = () => {
    if (!friend.server) return null;

    // Try to find the server in live server data
    const liveServer = servers.find((s) => s.name === friend.server!.name);
    if (liveServer && liveServer.mapName) {
      return liveServer.mapName;
    }

    // Fallback to cached friend data
    return friend.server.mapName || friend.server.gameType;
  };

  // Helper function to get display name
  const getDisplayName = () => {
    if (friend.nickname) {
      return `${friend.nickname} (${displayUsername(friend.username)})`;
    }
    return displayUsername(friend.username);
  };
  const showContextMenu = activeContextMenu === friend.id;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: friend.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Calculate context menu position to avoid going off-screen
  const calculateContextMenuPosition = (clientX: number, clientY: number) => {
    const menuWidth = 180; // Approximate width of context menu
    const menuHeight = 300; // Approximate height of context menu (larger for friend menu)
    const padding = 10; // Padding from screen edges

    let x = clientX;
    let y = clientY;

    // Check if menu would go off the right edge
    if (x + menuWidth > window.innerWidth - padding) {
      x = window.innerWidth - menuWidth - padding;
    }

    // Check if menu would go off the bottom edge
    if (y + menuHeight > window.innerHeight - padding) {
      // Position the menu so its bottom is just above the cursor
      y = clientY - menuHeight - 8; // Small gap between cursor and menu bottom
      // If positioning above would put the menu off the top of the screen
      if (y < padding) {
        // Fall back to positioning at the top of the screen
        y = padding;
      }
    }

    return { x, y };
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const position = calculateContextMenuPosition(e.clientX, e.clientY);
    setContextMenuPosition(position);
    setActiveContextMenu(friend.id);
  };

  const handleRefresh = async () => {
    setActiveContextMenu(null);
    onRefresh();
  };

  const handleRemove = () => {
    setActiveContextMenu(null);
    onRemove();
  };

  const handleNotificationSettings = () => {
    setActiveContextMenu(null);
    onNotificationSettings();
  };

  const handleMoveToFolder = (folderId: string) => {
    setActiveContextMenu(null);
    if (onMoveToFolder) {
      onMoveToFolder(folderId);
    }
  };

  const handleRename = () => {
    setActiveContextMenu(null);
    setRenameValue(friend.nickname || '');
    setIsRenaming(true);
  };

  const handleRenameSubmit = () => {
    renameFriend(friend.id, renameValue);
    setIsRenaming(false);
  };

  const handleRenameCancel = () => {
    setRenameValue(friend.nickname || '');
    setIsRenaming(false);
  };

  const handleRenameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleRenameSubmit();
    } else if (e.key === 'Escape') {
      handleRenameCancel();
    }
  };

  // Context menu is managed globally in FriendListContainer

  const getStatusColor = () => {
    switch (friend.status) {
      case 'online':
        return 'bg-ddnet-secondary';
      case 'offline':
        return 'bg-ddnet-gray-400';
      default:
        return 'bg-ddnet-accent';
    }
  };

  const getStatusText = () => {
    switch (friend.status) {
      case 'online':
        return friend.server ? `Playing on ${friend.server.name}` : 'Online';
      case 'offline':
        if (friend.lastSeen) {
          try {
            const lastSeenDate =
              friend.lastSeen instanceof Date
                ? friend.lastSeen
                : new Date(friend.lastSeen);
            if (!isNaN(lastSeenDate.getTime())) {
              return `Last online ${formatDistanceToNow(lastSeenDate, { addSuffix: true })}`;
            }
          } catch (error) {
            logger.warn('Invalid lastSeen date:', friend.lastSeen);
          }
        }
        return 'Offline';
      default:
        return 'Status unknown';
    }
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={`
          bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg shadow-sm
          ${isSelected ? 'ring-2 ring-dark-accent-primary' : ''}
          ${isDragging ? 'opacity-50' : ''}
          transition-all duration-200 hover:shadow-md dark:hover:bg-dark-surface-secondary
        `}
        onContextMenu={handleContextMenu}
      >
        {/* Main Friend Row */}
        <div
          className="flex items-center p-3 cursor-pointer"
          onClick={onSelect}
          {...attributes}
          {...listeners}
        >
          {/* Drag Handle */}
          <div className="mr-3 text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:text-dark-text-tertiary dark:hover:text-dark-text-secondary">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M7 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
            </svg>
          </div>

          {/* Status Indicator */}
          <div className={`w-3 h-3 rounded-full mr-3 ${getStatusColor()}`} />

          {/* Friend Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center">
              {isRenaming ? (
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={handleRenameSubmit}
                  onKeyDown={handleRenameKeyDown}
                  className="font-medium text-ddnet-gray-900 dark:text-dark-text-primary bg-transparent border-b border-dark-accent-primary focus:outline-none truncate"
                  placeholder="Enter nickname..."
                  autoFocus
                />
              ) : (
                <span className="font-medium text-ddnet-gray-900 dark:text-dark-text-primary truncate">
                  {getDisplayName()}
                </span>
              )}
            </div>

            <p className="text-sm text-ddnet-gray-600 dark:text-ddnet-gray-400 truncate">
              {friend.status === 'online' && friend.server ? (
                <span className="flex items-center space-x-1">
                  <span>Playing on {friend.server.name}</span>
                  {friend.server.isKOG && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-ddnet-accent text-white">
                      KOG
                    </span>
                  )}
                </span>
              ) : (
                getStatusText()
              )}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 ml-3">
            {/* Notification Bell */}
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleNotificationSettings();
              }}
              className={`p-1 rounded transition-colors ${
                friend.notificationSettings.onOnline ||
                friend.notificationSettings.onOffline ||
                friend.notificationSettings.onServerChange
                  ? 'text-ddnet-accent hover:text-ddnet-accent/80'
                  : 'text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:hover:text-ddnet-gray-300'
              }`}
              title={
                friend.notificationSettings.onOnline ||
                friend.notificationSettings.onOffline ||
                friend.notificationSettings.onServerChange
                  ? 'Notifications enabled'
                  : 'Notifications disabled'
              }
            >
              {friend.notificationSettings.onOnline ||
              friend.notificationSettings.onOffline ||
              friend.notificationSettings.onServerChange ? (
                <BellIcon className="w-4 h-4" />
              ) : (
                <BellSlashIcon className="w-4 h-4" />
              )}
            </button>

            {/* Individual Refresh */}
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleRefresh();
              }}
              disabled={isRefreshing || isGlobalRefreshing}
              className={`p-1 rounded transition-colors ${
                isRefreshing || isGlobalRefreshing
                  ? 'text-ddnet-gray-300 cursor-not-allowed'
                  : 'text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:hover:text-ddnet-gray-300'
              }`}
              title={
                isGlobalRefreshing
                  ? 'Refresh all in progress...'
                  : isRefreshing
                    ? 'Refreshing...'
                    : 'Refresh friend status'
              }
            >
              <svg
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
            </button>

            {/* Expand/Collapse Indicator */}
            <svg
              className={`w-4 h-4 text-ddnet-gray-400 transform transition-transform ${
                isExpanded ? 'rotate-180' : ''
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="px-3 pb-3 border-t border-ddnet-gray-200 dark:border-ddnet-gray-700 animate-slide-up">
            <div className="pt-3 space-y-3">
              {friend.server && (
                <>
                  {/* Server Name */}
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                      Server:
                    </span>
                    <span className="text-ddnet-gray-900 dark:text-white font-medium">
                      {friend.server.name}
                    </span>
                  </div>

                  {/* Map Name - Only show if we have meaningful map data */}
                  {friend.server.gameType !== 'DDNet' && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                        Map:
                      </span>
                      <div className="flex items-center gap-1">
                        <MapIcon className="w-4 h-4 text-ddnet-gray-400" />
                        <span className="text-ddnet-gray-900 dark:text-white font-medium">
                          {getCurrentMapName()}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Players with visual indicator */}
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                      Players:
                    </span>
                    <div className="flex items-center gap-1">
                      <UsersIcon className="w-4 h-4 text-ddnet-gray-400" />
                      <span className="text-ddnet-gray-900 dark:text-white">
                        {friend.server.playerCount || 0}/
                        {friend.server.maxPlayers || 0}
                      </span>
                    </div>
                  </div>

                  {/* Game Type */}
                  <div className="flex justify-between text-sm">
                    <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                      Type:
                    </span>
                    <span className="text-ddnet-gray-900 dark:text-white">
                      {friend.server.gameType}
                    </span>
                  </div>
                </>
              )}

              {/* Last Seen (show for all offline friends) */}
              {friend.status === 'offline' &&
                (() => {
                  if (friend.lastSeen) {
                    try {
                      const lastSeenDate =
                        friend.lastSeen instanceof Date
                          ? friend.lastSeen
                          : new Date(friend.lastSeen);
                      if (!isNaN(lastSeenDate.getTime())) {
                        return (
                          <div className="flex justify-between text-sm">
                            <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                              Last Seen:
                            </span>
                            <span className="text-ddnet-gray-900 dark:text-white">
                              {formatDistanceToNow(lastSeenDate, {
                                addSuffix: true,
                              })}
                            </span>
                          </div>
                        );
                      }
                    } catch (error) {
                      logger.warn(
                        'Invalid lastSeen date in details:',
                        friend.lastSeen
                      );
                    }
                  }
                  // Show "Never" if no valid lastSeen date
                  return (
                    <div className="flex justify-between text-sm">
                      <span className="text-ddnet-gray-600 dark:text-ddnet-gray-400">
                        Last Seen:
                      </span>
                      <span className="text-ddnet-gray-900 dark:text-white">
                        Never
                      </span>
                    </div>
                  );
                })()}

              {/* Server Navigation Buttons */}
              {friend.server && friend.status === 'online' && (
                <div className="flex gap-2 mt-4 pt-3 border-t border-ddnet-gray-200 dark:border-ddnet-gray-700">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenServerBrowser?.(friend.server!);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover transition-colors"
                    title="View server in browser"
                  >
                    <ServerIcon className="w-4 h-4" />
                    <span>Server Browser</span>
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenPlayerList?.(friend.server!);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm bg-dark-surface-secondary dark:bg-dark-surface-secondary text-dark-text-primary dark:text-dark-text-primary border border-dark-border-primary rounded-md hover:bg-dark-surface-hover dark:hover:bg-dark-surface-hover transition-colors"
                    title="View players on this server"
                  >
                    <UsersIcon className="w-4 h-4" />
                    <span>View Players</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Context Menu */}
      {showContextMenu && (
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
            onClick={handleRefresh}
            className="w-full px-4 py-2 text-left text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            <span>Refresh Status</span>
          </button>

          <button
            onClick={handleNotificationSettings}
            className="w-full px-4 py-2 text-left text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-5 5v-5zM4 19h6v-2H4v2zM4 15h8v-2H4v2zM4 11h8V9H4v2z"
              />
            </svg>
            <span>Notification Settings</span>
          </button>

          <button
            onClick={handleRename}
            className="w-full px-4 py-2 text-left text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
              />
            </svg>
            <span>Rename</span>
          </button>

          {/* Add to Folder Section */}
          {folders.length > 0 && (
            <>
              <hr className="my-1 border-ddnet-gray-200 dark:border-ddnet-gray-700" />
              <div className="px-3 py-1 text-xs font-medium text-ddnet-gray-500 dark:text-ddnet-gray-400 uppercase tracking-wide">
                Move to Folder
              </div>
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => handleMoveToFolder(folder.id)}
                  className="w-full px-4 py-2 text-left text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
                >
                  <svg
                    className="w-4 h-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                  </svg>
                  <span>{folder.name}</span>
                </button>
              ))}
              {friend.folderId && (
                <button
                  onClick={() => handleMoveToFolder('')}
                  className="w-full px-4 py-2 text-left text-sm text-ddnet-gray-700 dark:text-dark-text-secondary hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a1 1 0 00-1-1H6a1 1 0 01-1-1V7a1 1 0 011-1h14a1 1 0 011 1v2"
                    />
                  </svg>
                  <span>Remove from Folder</span>
                </button>
              )}
            </>
          )}

          <hr className="my-1 border-ddnet-gray-200 dark:border-ddnet-gray-700" />

          <button
            onClick={handleRemove}
            className="w-full px-4 py-2 text-left text-sm text-ddnet-danger hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
            <span>Remove Friend</span>
          </button>
        </div>
      )}
    </>
  );
};

export default FriendItem;
