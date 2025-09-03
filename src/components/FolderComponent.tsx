import React, { useState, useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  BellIcon,
  BellSlashIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { Folder, Friend } from '../types';
import { useAppStore } from '../store';

interface FolderComponentProps {
  folder: Folder;
  friends: Friend[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onRename: (newName: string) => void;
  onDelete: () => void;
  onNotificationSettings: () => void;
  onRefreshFolder: (folderId: string) => Promise<void>;
  children?: React.ReactNode;
  draggedItem?: Friend | Folder | null;
  isGlobalRefreshing?: boolean;
}

const FolderComponent: React.FC<FolderComponentProps> = ({
  folder,
  friends,
  isExpanded,
  onToggleExpanded,
  onRename,
  onDelete,
  onNotificationSettings,
  onRefreshFolder,
  children,
  draggedItem,
  isGlobalRefreshing = false,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(folder.name);
  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,
    y: 0,
  });
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const { activeContextMenu, setActiveContextMenu, refreshingFolders } =
    useAppStore();
  const showContextMenu = activeContextMenu === folder.id;

  const {
    attributes,
    listeners,
    setNodeRef: setSortableNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: folder.id });

  // Disable the folder content drop zone when dragging friends from within the same folder
  const isDraggingFromSameFolder = React.useMemo(() => {
    if (!draggedItem || !('username' in draggedItem)) {
      return false;
    }
    return draggedItem.folderId === folder.id;
  }, [draggedItem, folder.id]);

  // Main folder drop zone (content area)
  const { setNodeRef: setDroppableNodeRef, isOver } = useDroppable({
    id: `${folder.id}-content`,
    disabled: isDraggingFromSameFolder,
    data: { type: 'folder', folderId: folder.id },
  });

  // Separate droppable for the header only
  const { setNodeRef: setHeaderDroppableRef, isOver: isOverHeader } =
    useDroppable({
      id: `${folder.id}-header`,
      data: { type: 'folder', folderId: folder.id },
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const folderFriends = friends.filter((f) => f.folderId === folder.id);
  const onlineFriends = folderFriends.filter(
    (f) => f.status === 'online'
  ).length;

  // Determine if the dragged item is from outside this folder
  const isDraggedFromOutside = React.useMemo(() => {
    if (!draggedItem || !('username' in draggedItem)) {
      return false;
    }

    return draggedItem.folderId !== folder.id;
  }, [draggedItem, folder.id]);

  // Show blue highlight only when hovering over header AND dragging from outside the folder
  const shouldShowBlueHighlight = isOverHeader && isDraggedFromOutside;

  // Calculate context menu position to avoid going off-screen
  const calculateContextMenuPosition = (clientX: number, clientY: number) => {
    const menuWidth = 180; // Approximate width of context menu
    const menuHeight = 120; // Approximate height of context menu
    const padding = 10; // Padding from screen edges

    let x = clientX;
    let y = clientY;

    // Check if menu would go off the right edge
    if (x + menuWidth > window.innerWidth - padding) {
      x = window.innerWidth - menuWidth - padding;
    }

    // Check if menu would go off the bottom edge
    if (y + menuHeight > window.innerHeight - padding) {
      y = clientY - menuHeight; // Position above the cursor
      // If still off-screen, position at the bottom with padding
      if (y < padding) {
        y = window.innerHeight - menuHeight - padding;
      }
    }

    return { x, y };
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const position = calculateContextMenuPosition(e.clientX, e.clientY);
    setContextMenuPosition(position);
    setActiveContextMenu(folder.id);
  };

  const handleRename = () => {
    setActiveContextMenu(null);
    setIsEditing(true);
  };

  const handleDelete = () => {
    setActiveContextMenu(null);
    onDelete();
  };

  const handleNotificationSettings = () => {
    setActiveContextMenu(null);
    onNotificationSettings();
  };

  const handleRefreshFolder = async () => {
    setActiveContextMenu(null);
    await onRefreshFolder(folder.id);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editName.trim() && editName.trim() !== folder.name) {
      onRename(editName.trim());
    }
    setIsEditing(false);
    setEditName(folder.name);
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditName(folder.name);
  };

  // Context menu is managed globally in FriendListContainer

  return (
    <>
      <div
        ref={(node) => {
          setSortableNodeRef(node);
          setDroppableNodeRef(node);
        }}
        style={style}
        className={`
          bg-ddnet-gray-100 dark:bg-dark-surface-secondary border rounded-lg
          ${isDragging ? 'opacity-50' : ''}
          ${isOver && !isDraggingFromSameFolder ? 'border-dark-accent-primary shadow-md' : 'border-ddnet-gray-200 dark:border-dark-border-primary'}
          transition-all duration-200
        `}
        onContextMenu={handleContextMenu}
      >
        {/* Folder Header */}
        <div
          ref={setHeaderDroppableRef}
          className={`flex items-center p-3 cursor-pointer rounded-t-lg transition-colors ${
            shouldShowBlueHighlight
              ? 'bg-dark-accent-primary/10 dark:bg-dark-accent-primary/20'
              : 'hover:bg-ddnet-gray-200 dark:hover:bg-dark-surface-hover'
          }`}
          onClick={onToggleExpanded}
          {...attributes}
          {...listeners}
        >
          {/* Drag Handle */}
          <div className="mr-3 text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:text-dark-text-tertiary dark:hover:text-dark-text-secondary">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M7 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
            </svg>
          </div>

          {/* Folder Icon */}
          <div className="mr-3 text-ddnet-accent">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
            </svg>
          </div>

          {/* Folder Name */}
          <div className="flex-1 min-w-0">
            {isEditing ? (
              <form
                onSubmit={handleEditSubmit}
                className="flex items-center space-x-2"
              >
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={handleEditCancel}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      handleEditCancel();
                    }
                  }}
                  className="flex-1 px-2 py-1 text-sm border border-ddnet-gray-300 dark:border-dark-border-primary rounded bg-white dark:bg-dark-surface-secondary text-ddnet-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-dark-accent-primary"
                  autoFocus
                  maxLength={50}
                />
              </form>
            ) : (
              <div className="flex items-center space-x-2">
                <span className="font-medium text-ddnet-gray-900 dark:text-white truncate">
                  {folder.name}
                </span>

                {/* Friend Count Badge */}
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-dark-accent-primary text-white">
                  {onlineFriends}/{folderFriends.length}
                </span>
              </div>
            )}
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
                folder.notificationSettings.onOnline ||
                folder.notificationSettings.onOffline ||
                folder.notificationSettings.onServerChange
                  ? 'text-ddnet-accent hover:text-ddnet-accent/80'
                  : 'text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:hover:text-ddnet-gray-300'
              }`}
              title={
                folder.notificationSettings.onOnline ||
                folder.notificationSettings.onOffline ||
                folder.notificationSettings.onServerChange
                  ? 'Folder notifications enabled'
                  : 'Folder notifications disabled'
              }
            >
              {folder.notificationSettings.onOnline ||
              folder.notificationSettings.onOffline ||
              folder.notificationSettings.onServerChange ? (
                <BellIcon className="w-4 h-4" />
              ) : (
                <BellSlashIcon className="w-4 h-4" />
              )}
            </button>

            {/* Refresh Button */}
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleRefreshFolder();
              }}
              disabled={refreshingFolders.has(folder.id) || isGlobalRefreshing}
              className={`p-1 rounded transition-colors ${
                refreshingFolders.has(folder.id) || isGlobalRefreshing
                  ? 'text-ddnet-gray-300 cursor-not-allowed'
                  : 'text-ddnet-gray-400 hover:text-ddnet-gray-600 dark:hover:text-ddnet-gray-300'
              }`}
              title={
                isGlobalRefreshing
                  ? 'Refresh all in progress...'
                  : refreshingFolders.has(folder.id)
                    ? 'Refreshing folder...'
                    : 'Refresh all friends in folder'
              }
            >
              <ArrowPathIcon
                className={`w-4 h-4 ${
                  refreshingFolders.has(folder.id) ? 'animate-spin' : ''
                }`}
              />
            </button>

            {/* Expand/Collapse Icon */}
            <svg
              className={`w-4 h-4 text-ddnet-gray-400 transform transition-transform ${
                isExpanded ? 'rotate-90' : ''
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </div>
        </div>

        {/* Folder Content */}
        {isExpanded && (
          <div className="px-3 pb-3">
            {folderFriends.length === 0 ? (
              <div className="py-8 text-center">
                <div className="text-ddnet-gray-400 mb-2">
                  <svg
                    className="w-8 h-8 mx-auto"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <p className="text-sm text-ddnet-gray-500 dark:text-ddnet-gray-400">
                  No friends in this folder
                </p>
                <p className="text-xs text-ddnet-gray-400 dark:text-ddnet-gray-500 mt-1">
                  Drag friends here to organize them
                </p>
              </div>
            ) : (
              <div className="space-y-2">{children}</div>
            )}
          </div>
        )}
      </div>

      {/* Context Menu */}
      {showContextMenu && (
        <div
          ref={contextMenuRef}
          data-context-menu
          className="fixed z-50 bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg shadow-lg py-1 min-w-[180px]"
          style={{
            left: contextMenuPosition.x,
            top: contextMenuPosition.y,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleRefreshFolder}
            disabled={refreshingFolders.has(folder.id) || isGlobalRefreshing}
            className={`w-full px-4 py-2 text-left text-sm hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover flex items-center space-x-2 ${
              refreshingFolders.has(folder.id) || isGlobalRefreshing
                ? 'text-ddnet-gray-400 cursor-not-allowed'
                : 'text-ddnet-gray-700 dark:text-dark-text-secondary'
            }`}
          >
            <ArrowPathIcon
              className={`w-4 h-4 ${
                refreshingFolders.has(folder.id) ? 'animate-spin' : ''
              }`}
            />
            <span>Refresh All Friends</span>
          </button>

          <hr className="my-1 border-ddnet-gray-200 dark:border-ddnet-gray-700" />

          <button
            onClick={handleRename}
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
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
            <span>Rename Folder</span>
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
            <span>Bulk Notifications</span>
          </button>

          <hr className="my-1 border-ddnet-gray-200 dark:border-ddnet-gray-700" />

          <button
            onClick={handleDelete}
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
            <span>Delete Folder</span>
          </button>
        </div>
      )}
    </>
  );
};

export default FolderComponent;
