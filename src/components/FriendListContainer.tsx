import React, { useMemo, useEffect, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  pointerWithin,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useAppStore } from '../store';
import { Friend, Folder, Server, ParsedServer } from '../types';
import FriendItem from './FriendItem';
import FolderComponent from './FolderComponent';
import { CreateFolderModal } from './CreateFolderModal';
import { ServerBrowser } from './ServerBrowser';
import { PlayerListModal } from './PlayerListModal';
import { useServerData } from '../hooks/useServerData';

// Root Drop Zone - covers entire scrollable area
const RootDropZone: React.FC<{
  children: React.ReactNode;
  onContextMenu: (e: React.MouseEvent) => void;
  draggedItem: Friend | Folder | null;
  isOverRootFriend: boolean;
}> = ({ children, onContextMenu, draggedItem, isOverRootFriend }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: 'root-area',
    data: { type: 'root' },
  });

  // Show highlight when:
  // 1. Hovering over root area directly (isOver), OR
  // 2. Hovering over a root friend while dragging from a folder (cross-context)
  const shouldHighlight =
    isOver ||
    (isOverRootFriend &&
      draggedItem &&
      'username' in draggedItem &&
      draggedItem.folderId !== undefined); // dragging from folder to root

  return (
    <div
      ref={setNodeRef}
      className={`flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3 transition-colors min-h-0 ${
        shouldHighlight ? 'bg-ddnet-primary/5' : ''
      }`}
      onContextMenu={onContextMenu}
      style={{ minHeight: '200px' }}
    >
      {children}
    </div>
  );
};

// Empty State Root Drop Zone
const EmptyStateDropZone: React.FC<{
  children: React.ReactNode;
  onContextMenu: (e: React.MouseEvent) => void;
}> = ({ children, onContextMenu }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: 'root-area',
    data: { type: 'root' },
  });

  return (
    <div
      ref={setNodeRef}
      className={`flex-1 flex items-center justify-center p-8 transition-colors ${
        isOver ? 'bg-ddnet-primary/5' : ''
      }`}
      onContextMenu={onContextMenu}
    >
      {children}
    </div>
  );
};

interface FriendListContainerProps {
  onRefreshFriend: (friendId: string) => Promise<void>;
  onRefreshFolder: (folderId: string) => Promise<void>;
  onNotificationSettings: (friendId: string) => void;
  onFolderNotificationSettings: (folderId: string) => void;
  handleMoveToFolder: (friendId: string, folderId: string | undefined) => void;
  isRefreshing: boolean;
}

const FriendListContainer: React.FC<FriendListContainerProps> = ({
  onRefreshFriend,
  onRefreshFolder,
  onNotificationSettings,
  onFolderNotificationSettings,
  handleMoveToFolder,
  isRefreshing,
}) => {
  const {
    friends,
    folders,
    selectedFriendId,
    expandedFolders,
    refreshingFriends,
    setSelectedFriend,
    toggleFolderExpanded,
    removeFriend,
    moveFriend,
    removeFolder,
    renameFolder,
    moveFolder,
    activeContextMenu,
    setActiveContextMenu,
    isCreateFolderModalOpen,
    setCreateFolderModalOpen,
  } = useAppStore();

  // Get server data for player list functionality
  const { servers } = useServerData();

  const [draggedItem, setDraggedItem] = React.useState<Friend | Folder | null>(
    null
  );
  const [isOverRootFriend, setIsOverRootFriend] = React.useState(false);
  const [contextMenuPosition, setContextMenuPosition] = React.useState({
    x: 0,
    y: 0,
  });
  const showContextMenu = activeContextMenu === 'empty-area';

  // Modal states for server navigation
  const [showServerBrowser, setShowServerBrowser] = useState(false);
  const [showPlayerList, setShowPlayerList] = useState(false);
  const [selectedServer, setSelectedServer] = useState<ParsedServer | null>(
    null
  );
  const [highlightServerName, setHighlightServerName] = useState<
    string | undefined
  >(undefined);

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Only close if there's an active context menu
      if (!activeContextMenu) return;

      const target = event.target as Element;

      // Check if the click is inside any context menu
      const contextMenus = document.querySelectorAll('[data-context-menu]');
      const isInsideContextMenu = Array.from(contextMenus).some((menu) =>
        menu.contains(target)
      );

      // If click is outside all context menus, close the active one
      if (!isInsideContextMenu) {
        setActiveContextMenu(null);
      }
    };

    // Add event listener when there's an active context menu
    if (activeContextMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    // Cleanup
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeContextMenu, setActiveContextMenu]);

  // Listen for modal server browser requests from dashboard
  useEffect(() => {
    const handleOpenModalServerBrowser = (event: CustomEvent) => {
      const { serverName, serverId } = event.detail;

      // Create a parsed server object for the modal
      const parsedServer: ParsedServer = {
        id: serverId || serverName,
        name: serverName,
        gameType: 'Unknown',
        location: 'Unknown',
        playerCount: 0,
        maxPlayers: 64,
        mapName: 'Unknown',
        isPassworded: false,
        requiresLogin: false,
        isKOG: false,
        connectedPlayers: [],
        addresses: [],
        version: 'Unknown',
      };

      setSelectedServer(parsedServer);
      setHighlightServerName(serverId || serverName);
      setShowServerBrowser(true);
    };

    window.addEventListener(
      'openServerBrowserModal',
      handleOpenModalServerBrowser as EventListener
    );

    return () => {
      window.removeEventListener(
        'openServerBrowserModal',
        handleOpenModalServerBrowser as EventListener
      );
    };
  }, []);

  // Custom collision detection with clear priority: folders first, then root
  const customCollisionDetection = (args: any) => {
    const allCollisions = pointerWithin(args);

    if (allCollisions.length === 0) {
      return closestCorners(args);
    }

    // Priority 1: Check for folder collisions (including headers and content)
    const folderCollision = allCollisions.find((collision: any) => {
      const id = collision.id as string;
      return folders.some(
        (f) => id === `${f.id}-header` || id === `${f.id}-content`
      );
    });

    if (folderCollision) {
      return [folderCollision];
    }

    // Priority 2: Check for friend collisions (for reordering)
    const friendCollision = allCollisions.find((collision: any) => {
      return friends.some((f) => f.id === collision.id);
    });

    if (friendCollision) {
      return [friendCollision];
    }

    // Priority 3: Root area (fallback)
    const rootCollision = allCollisions.find(
      (collision: any) => collision.id === 'root-area'
    );

    if (rootCollision) {
      return [rootCollision];
    }

    return closestCorners(args);
  };

  // Configure sensors for drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    })
  );

  // Sort folders and friends by order
  const sortedFolders = useMemo(
    () => [...folders].sort((a, b) => a.order - b.order),
    [folders]
  );

  const rootFriends = useMemo(
    () => friends.filter((f) => !f.folderId).sort((a, b) => a.order - b.order),
    [friends]
  );

  const getFolderFriends = (folderId: string) =>
    friends
      .filter((f) => f.folderId === folderId)
      .sort((a, b) => a.order - b.order);

  // Separate sortable contexts for folders and root friends
  const folderItems = useMemo(
    () => sortedFolders.map((f) => f.id),
    [sortedFolders]
  );

  const rootFriendItems = useMemo(
    () => rootFriends.map((f) => f.id),
    [rootFriends]
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;

    // Find the dragged item
    const friend = friends.find((f) => f.id === active.id);
    const folder = folders.find((f) => f.id === active.id);
    setDraggedItem(friend || folder || null);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;

    if (!over) {
      setIsOverRootFriend(false);
      return;
    }

    const overId = over.id as string;
    const overFriend = friends.find((f) => f.id === overId);

    // Check if we're hovering over a root friend (friend with no folderId)
    const isHoveringOverRootFriend = overFriend && !overFriend.folderId;
    setIsOverRootFriend(isHoveringOverRootFriend || false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    setDraggedItem(null);
    setIsOverRootFriend(false);

    if (!over) {
      return; // Dropped outside any zone - do nothing
    }

    const activeId = active.id as string;
    const overId = over.id as string;

    if (activeId === overId) return;

    const activeFriend = friends.find((f) => f.id === activeId);
    const activeFolder = folders.find((f) => f.id === activeId);
    const overFriend = friends.find((f) => f.id === overId);

    // Handle folder drops (including headers and content)
    let targetFolderId = overId;
    if (overId.endsWith('-header') || overId.endsWith('-content')) {
      targetFolderId = overId.replace('-header', '').replace('-content', '');
    }
    const overFolder = folders.find((f) => f.id === targetFolderId);

    // Case 1: Friend dropped on folder
    if (activeFriend && overFolder) {
      // Only move if not already in that folder
      if (activeFriend.folderId !== targetFolderId) {
        moveFriend(activeId, targetFolderId);
      }
      return;
    }

    // Case 2: Friend dropped on root area
    if (activeFriend && overId === 'root-area') {
      // Move to bottom of root friends list (works for both folder->root and root reordering)
      const lastRootFriendIndex = rootFriends.length;
      moveFriend(activeId, undefined, lastRootFriendIndex);
      return;
    }

    // Case 3: Friend dropped on another friend
    if (activeFriend && overFriend) {
      const activeFriendData = friends.find((f) => f.id === activeId);
      const overFriendData = friends.find((f) => f.id === overId);

      if (activeFriendData && overFriendData) {
        // Check if it's same context (reordering) or cross-context (move)
        if (activeFriendData.folderId === overFriendData.folderId) {
          // Same context: Reorder within the same folder/root
          const contextFriends = activeFriendData.folderId
            ? getFolderFriends(activeFriendData.folderId)
            : rootFriends;

          const overIndex = contextFriends.findIndex((f) => f.id === overId);
          if (overIndex !== -1) {
            moveFriend(activeId, activeFriendData.folderId, overIndex);
          }
        } else {
          // Cross-context: Move to the target friend's context
          moveFriend(activeId, overFriendData.folderId);
        }
      }
      return;
    }

    // Case 4: Folder reordering (only allow folder-to-folder drops)
    if (activeFolder && overFolder) {
      const overIndex = sortedFolders.findIndex((f) => f.id === targetFolderId);
      if (overIndex !== -1) {
        moveFolder(activeId, overIndex);
      }
      return;
    }

    // Case 5: Folder dropped on root area (move to bottom of folder list)
    if (activeFolder && overId === 'root-area') {
      // Move folder to the bottom of the folder list
      const lastFolderIndex = sortedFolders.length - 1;
      moveFolder(activeId, lastFolderIndex);
      return;
    }

    // Case 6: Folder dropped on root friend (move to bottom of folder list)
    if (activeFolder && overFriend && !overFriend.folderId) {
      // When dragging a folder onto a root friend, place it at the bottom of folders
      const lastFolderIndex = sortedFolders.length - 1;
      moveFolder(activeId, lastFolderIndex);
      return;
    }
  };

  const handleFriendSelect = (friendId: string) => {
    setSelectedFriend(selectedFriendId === friendId ? undefined : friendId);
  };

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

  // Server navigation handlers
  const handleOpenServerBrowser = (server: Server) => {
    // Check if we're in dashboard mode (screen width >= 1440px)
    const isDashboardMode = window.innerWidth >= 1440;

    if (isDashboardMode) {
      // In dashboard mode, try to find and highlight in embedded browser
      // We'll emit a custom event that the dashboard can listen to
      const event = new CustomEvent('highlightServerInDashboard', {
        detail: {
          serverName: server.name,
          serverId: server.name, // Use name as fallback, dashboard will find proper ID
        },
      });
      window.dispatchEvent(event);
      return;
    }

    // Fallback to modal for mobile/tablet
    const parsedServer: ParsedServer = {
      id: server.name, // Use name as ID since we don't have address
      name: server.name,
      gameType: server.gameType,
      location: 'Unknown', // Not available in Server type
      playerCount: server.playerCount,
      maxPlayers: server.maxPlayers,
      mapName: server.gameType, // Use gameType as map name fallback
      isPassworded: false, // Not available in Server type
      requiresLogin: false, // Not available in Server type
      isKOG: server.isKOG,
      connectedPlayers: [], // Not available in Server type
      addresses: [], // Not available in Server type
      version: 'Unknown', // Not available in Server type
    };
    setSelectedServer(parsedServer);
    setHighlightServerName(server.name);
    setShowServerBrowser(true);
  };

  const handleOpenPlayerList = (server: Server) => {
    // Try to find the server in the current server data to get connected players
    const serverData = servers.find((s) => s.name === server.name);

    if (serverData) {
      // Use the existing server data with connected players
      setSelectedServer(serverData);
    } else {
      // Fallback: create ParsedServer with the data we have
      // The PlayerListModal will show the correct player count even if connectedPlayers is empty
      const parsedServer: ParsedServer = {
        id: server.name,
        name: server.name,
        gameType: server.gameType,
        location: 'Unknown',
        playerCount: server.playerCount,
        maxPlayers: server.maxPlayers,
        mapName: server.mapName || 'Unknown Map', // Use map name if available
        isPassworded: false,
        requiresLogin: false,
        isKOG: server.isKOG,
        connectedPlayers: [], // Empty but playerCount will show correct number
        addresses: [],
        version: 'Unknown',
      };
      setSelectedServer(parsedServer);
    }

    setShowPlayerList(true);
  };

  const renderDragOverlay = () => {
    if (!draggedItem) return null;

    if ('username' in draggedItem) {
      // Rendering friend overlay
      return (
        <div className="bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg shadow-lg opacity-90 transform rotate-3">
          <FriendItem
            friend={draggedItem}
            isSelected={false}
            isExpanded={false}
            isRefreshing={false}
            onSelect={() => {}}
            onRemove={() => {}}
            onRefresh={async () => {}}
            onNotificationSettings={() => {}}
            onMoveToFolder={() => {}}
          />
        </div>
      );
    } else {
      // Rendering folder overlay
      return (
        <div className="bg-ddnet-gray-50 dark:bg-dark-surface-secondary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg shadow-lg opacity-90 transform rotate-3">
          <div className="flex items-center p-3">
            <div className="mr-3 text-ddnet-accent">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
            </div>
            <span className="font-medium text-ddnet-gray-900 dark:text-white">
              {draggedItem.name}
            </span>
          </div>
        </div>
      );
    }
  };

  // Empty state
  if (friends.length === 0 && folders.length === 0) {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={customCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <EmptyStateDropZone onContextMenu={handleEmptyAreaContextMenu}>
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 text-ddnet-gray-300 dark:text-ddnet-gray-600">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-ddnet-gray-900 dark:text-white mb-2">
              No friends added yet
            </h3>
            <p className="text-ddnet-gray-500 dark:text-ddnet-gray-400 mb-4">
              Add your first friend using the input field above to start
              tracking their DDNet activity.
            </p>
            <div className="text-sm text-ddnet-gray-400 dark:text-ddnet-gray-500">
              <p>💡 Right-click to create folders and organize your friends</p>
            </div>
          </div>
        </EmptyStateDropZone>

        <DragOverlay>{renderDragOverlay()}</DragOverlay>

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

        {/* Create Folder Modal */}
        <CreateFolderModal
          isOpen={isCreateFolderModalOpen}
          onClose={() => setCreateFolderModalOpen(false)}
        />
      </DndContext>
    );
  }

  // Main content with folders and friends
  return (
    <div className="h-full flex flex-col overflow-hidden min-h-0">
      <DndContext
        sensors={sensors}
        collisionDetection={customCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <RootDropZone
          onContextMenu={handleEmptyAreaContextMenu}
          draggedItem={draggedItem}
          isOverRootFriend={isOverRootFriend}
        >
          {/* Folders Section - Separate sortable context */}
          {sortedFolders.length > 0 && (
            <SortableContext
              items={folderItems}
              strategy={verticalListSortingStrategy}
            >
              {sortedFolders.map((folder) => {
                const folderFriends = getFolderFriends(folder.id);
                const isExpanded = expandedFolders.has(folder.id);

                return (
                  <FolderComponent
                    key={folder.id}
                    folder={folder}
                    friends={folderFriends}
                    isExpanded={isExpanded}
                    onToggleExpanded={() => toggleFolderExpanded(folder.id)}
                    onRename={(newName) => renameFolder(folder.id, newName)}
                    onDelete={() => removeFolder(folder.id)}
                    onNotificationSettings={() =>
                      onFolderNotificationSettings(folder.id)
                    }
                    onRefreshFolder={onRefreshFolder}
                    draggedItem={draggedItem}
                    isGlobalRefreshing={isRefreshing}
                  >
                    {/* Render friends in folder */}
                    <SortableContext
                      items={folderFriends.map((f) => f.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {folderFriends.map((friend) => (
                        <FriendItem
                          key={friend.id}
                          friend={friend}
                          isSelected={selectedFriendId === friend.id}
                          isExpanded={selectedFriendId === friend.id}
                          isRefreshing={refreshingFriends.has(friend.id)}
                          isGlobalRefreshing={isRefreshing}
                          onSelect={() => handleFriendSelect(friend.id)}
                          onRemove={() => removeFriend(friend.id)}
                          onRefresh={() => onRefreshFriend(friend.id)}
                          onNotificationSettings={() =>
                            onNotificationSettings(friend.id)
                          }
                          onMoveToFolder={(folderId) =>
                            handleMoveToFolder(friend.id, folderId)
                          }
                          onOpenServerBrowser={handleOpenServerBrowser}
                          onOpenPlayerList={handleOpenPlayerList}
                        />
                      ))}
                    </SortableContext>
                  </FolderComponent>
                );
              })}
            </SortableContext>
          )}

          {/* Root Friends Section - Separate sortable context */}
          {rootFriends.length > 0 && (
            <SortableContext
              items={rootFriendItems}
              strategy={verticalListSortingStrategy}
            >
              {rootFriends.map((friend) => (
                <FriendItem
                  key={friend.id}
                  friend={friend}
                  isSelected={selectedFriendId === friend.id}
                  isExpanded={selectedFriendId === friend.id}
                  isRefreshing={refreshingFriends.has(friend.id)}
                  isGlobalRefreshing={isRefreshing}
                  onSelect={() => handleFriendSelect(friend.id)}
                  onRemove={() => removeFriend(friend.id)}
                  onRefresh={() => onRefreshFriend(friend.id)}
                  onNotificationSettings={() =>
                    onNotificationSettings(friend.id)
                  }
                  onMoveToFolder={(folderId) =>
                    handleMoveToFolder(friend.id, folderId)
                  }
                  onOpenServerBrowser={handleOpenServerBrowser}
                  onOpenPlayerList={handleOpenPlayerList}
                />
              ))}
            </SortableContext>
          )}
        </RootDropZone>

        <DragOverlay>{renderDragOverlay()}</DragOverlay>
      </DndContext>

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

      {/* Create Folder Modal */}
      <CreateFolderModal
        isOpen={isCreateFolderModalOpen}
        onClose={() => setCreateFolderModalOpen(false)}
      />

      {/* Server Browser Modal */}
      {showServerBrowser && selectedServer && (
        <ServerBrowser
          onClose={() => {
            setShowServerBrowser(false);
            setHighlightServerName(undefined);
          }}
          highlightServer={highlightServerName}
          onHighlightCleared={() => setHighlightServerName(undefined)}
        />
      )}

      {/* Player List Modal */}
      {showPlayerList && selectedServer && (
        <PlayerListModal
          server={selectedServer}
          onClose={() => setShowPlayerList(false)}
        />
      )}
    </div>
  );
};

export default FriendListContainer;
