import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';

// Enable MapSet support for Immer
enableMapSet();
import {
  UIState,
  SettingsState,
  Friend,
  Folder,
  NotificationSettings,
  ParsedServer,
  ActivityEvent,
} from '../types';
import { ImportExportService } from '../services/importExport';

// UI State Slice
interface UIStateSlice extends UIState {
  setSelectedFriend: (friendId?: string) => void;
  toggleFolderExpanded: (folderId: string) => void;
  setAddFriendModalOpen: (open: boolean) => void;
  setTheme: (theme: UIState['theme']) => void;
  activeContextMenu: string | null;
  setActiveContextMenu: (menuId: string | null) => void;
  isCreateFolderModalOpen: boolean;
  setCreateFolderModalOpen: (open: boolean) => void;
  notificationSettingsModalFriendId: string | null;
  setNotificationSettingsModalFriendId: (friendId: string | null) => void;
  folderNotificationSettingsModalFolderId: string | null;
  setFolderNotificationSettingsModalFolderId: (folderId: string | null) => void;
  isImportExportModalOpen: boolean;
  setImportExportModalOpen: (open: boolean) => void;
}

// Friends State Slice
interface FriendsStateSlice {
  friends: Friend[];
  folders: Folder[];
  refreshingFriends: Set<string>;
  refreshingFolders: Set<string>;
  addFriend: (username: string) => Promise<string>;
  removeFriend: (friendId: string) => void;
  renameFriend: (friendId: string, nickname: string) => void;
  moveFriend: (friendId: string, folderId?: string, index?: number) => void;
  updateFriendStatus: (friendId: string, updates: Partial<Friend>) => void;
  setFriendRefreshing: (friendId: string, isRefreshing: boolean) => void;
  setFolderRefreshing: (folderId: string, isRefreshing: boolean) => void;
  addFolder: (name: string) => void;
  removeFolder: (folderId: string) => void;
  renameFolder: (folderId: string, newName: string) => void;
  moveFolder: (folderId: string, index: number) => void;
  updateFriendNotifications: (
    friendId: string,
    settings: NotificationSettings
  ) => void;
  updateFolderNotifications: (
    folderId: string,
    settings: NotificationSettings
  ) => void;
  updateFolderOverride: (folderId: string, override: boolean) => void;
  exportData: () => Promise<void>;
  importData: () => Promise<void>;
  createShareCode: () => Promise<string>;
  loadFromShareCode: (shareCode: string) => Promise<void>;
}

// Settings State Slice
interface SettingsStateSlice extends SettingsState {
  setAutoRefreshInterval: (interval: number) => void;
  setAutoRefreshEnabled: (enabled: boolean) => void;
  setDefaultNotificationSettings: (settings: NotificationSettings) => void;
  setCompactMode: (compact: boolean) => void;
  setExitBehavior: (behavior: 'ask' | 'quit' | 'tray') => void;
}

// Servers State Slice
interface ServersStateSlice {
  servers: ParsedServer[];
  lastServerRefresh: number;
  isRefreshingServers: boolean;
  serverStats: {
    totalServers: number;
    totalPlayers: number;
    kogServers: number;
    ddnetServers: number;
    regions: Map<string, number>;
  } | null;
  setServers: (servers: ParsedServer[]) => void;
  setServerRefreshing: (isRefreshing: boolean) => void;
  setServerStats: (stats: ServersStateSlice['serverStats']) => void;
  updateLastServerRefresh: () => void;
}

// Activity State Slice
interface ActivityStateSlice {
  activityEvents: ActivityEvent[];
  addActivityEvent: (event: Omit<ActivityEvent, 'id'>) => void;
  removeActivityEvent: (eventId: string) => void;
  clearAllActivityEvents: () => void;
}

// Combined Store Type
type AppStore = UIStateSlice &
  FriendsStateSlice &
  SettingsStateSlice &
  ServersStateSlice &
  ActivityStateSlice;

// Create the store
export const useAppStore = create<AppStore>()(
  persist(
    immer((set, get) => ({
      // UI State
      selectedFriendId: undefined,
      expandedFolders: new Set<string>(),
      isAddFriendModalOpen: false,
      theme: 'dark' as const,
      activeContextMenu: null,
      isCreateFolderModalOpen: false,
      notificationSettingsModalFriendId: null,
      folderNotificationSettingsModalFolderId: null,
      isImportExportModalOpen: false,

      // Friends State
      friends: [],
      folders: [],
      refreshingFriends: new Set<string>(),
      refreshingFolders: new Set<string>(),

      // Settings State
      autoRefreshInterval: 1,
      autoRefreshEnabled: true,
      defaultNotificationSettings: {
        onOnline: true,
        onOffline: false,
        onServerChange: true,
        useNativeNotifications: true,
      },
      compactMode: false,
      exitBehavior: 'ask',

      // Servers State
      servers: [],
      lastServerRefresh: 0,
      isRefreshingServers: false,
      serverStats: null,

      // Activity State
      activityEvents: [],

      // UI Actions
      setSelectedFriend: (friendId) =>
        set((state) => {
          state.selectedFriendId = friendId;
        }),

      toggleFolderExpanded: (folderId) =>
        set((state) => {
          if (state.expandedFolders.has(folderId)) {
            state.expandedFolders.delete(folderId);
          } else {
            state.expandedFolders.add(folderId);
          }
        }),

      setAddFriendModalOpen: (open) =>
        set((state) => {
          state.isAddFriendModalOpen = open;
        }),

      setTheme: (theme) =>
        set((state) => {
          state.theme = theme;
        }),

      setActiveContextMenu: (menuId) =>
        set((state) => {
          state.activeContextMenu = menuId;
        }),

      setCreateFolderModalOpen: (open) =>
        set((state) => {
          state.isCreateFolderModalOpen = open;
        }),

      setNotificationSettingsModalFriendId: (friendId) =>
        set((state) => {
          state.notificationSettingsModalFriendId = friendId;
        }),

      setFolderNotificationSettingsModalFolderId: (folderId) =>
        set((state) => {
          state.folderNotificationSettingsModalFolderId = folderId;
        }),

      setImportExportModalOpen: (open) =>
        set((state) => {
          state.isImportExportModalOpen = open;
        }),

      // Friends Actions
      addFriend: async (username) => {
        const friendId = crypto.randomUUID();
        const newFriend: Friend = {
          id: friendId,
          username,
          nickname: undefined,
          status: 'unknown',
          notificationSettings: get().defaultNotificationSettings,
          order: get().friends.length,
        };

        set((state) => {
          state.friends.push(newFriend);
        });

        // Return the friend ID so the caller can fetch initial status
        return friendId;
      },

      removeFriend: (friendId) =>
        set((state) => {
          state.friends = state.friends.filter((f) => f.id !== friendId);
          if (state.selectedFriendId === friendId) {
            state.selectedFriendId = undefined;
          }
        }),

      renameFriend: (friendId, nickname) =>
        set((state) => {
          const friend = state.friends.find((f) => f.id === friendId);
          if (friend) {
            friend.nickname = nickname.trim() || undefined;
          }
        }),

      moveFriend: (friendId, folderId, index) =>
        set((state) => {
          const friend = state.friends.find((f) => f.id === friendId);
          if (!friend) return;

          const oldFolderId = friend.folderId;
          friend.folderId = folderId;

          if (index !== undefined) {
            // Get friends in the target context (folder or root)
            const contextFriends = state.friends.filter(
              (f) => f.folderId === folderId && f.id !== friendId
            );

            // Sort by current order
            contextFriends.sort((a, b) => a.order - b.order);

            // Insert the moved friend at the target index
            contextFriends.splice(index, 0, friend);

            // Reassign order values
            contextFriends.forEach((f, i) => {
              f.order = i;
            });
          } else if (oldFolderId !== folderId) {
            // Moving to a different folder without specific index
            const contextFriends = state.friends.filter(
              (f) => f.folderId === folderId && f.id !== friendId
            );
            friend.order = contextFriends.length;
          }

          // Reorder remaining friends in the old context if folder changed
          if (oldFolderId !== folderId) {
            const oldContextFriends = state.friends.filter(
              (f) => f.folderId === oldFolderId && f.id !== friendId
            );
            oldContextFriends.sort((a, b) => a.order - b.order);
            oldContextFriends.forEach((f, i) => {
              f.order = i;
            });
          }
        }),

      updateFriendStatus: (friendId, updates) =>
        set((state) => {
          const friend = state.friends.find((f) => f.id === friendId);
          if (friend) {
            const oldStatus = friend.status;
            const oldServer = friend.server?.name;

            // Apply updates
            Object.assign(friend, updates);

            // Log activity events based on notification settings
            const notificationSettings = friend.notificationSettings;
            const friendName = friend.nickname || friend.username;

            // Log status changes
            if (oldStatus !== updates.status && updates.status) {
              if (
                updates.status === 'online' &&
                oldStatus === 'offline' &&
                notificationSettings.onOnline
              ) {
                const newEvent: ActivityEvent = {
                  id: crypto.randomUUID(),
                  type: 'online',
                  friendId: friend.id,
                  friendName,
                  timestamp: new Date(),
                  serverName: updates.server?.name,
                };
                state.activityEvents.unshift(newEvent);
              } else if (
                updates.status === 'offline' &&
                oldStatus === 'online' &&
                notificationSettings.onOffline
              ) {
                const newEvent: ActivityEvent = {
                  id: crypto.randomUUID(),
                  type: 'offline',
                  friendId: friend.id,
                  friendName,
                  timestamp: new Date(),
                };
                state.activityEvents.unshift(newEvent);
              }
            }

            // Log server changes
            if (
              updates.server?.name &&
              oldServer &&
              updates.server.name !== oldServer &&
              notificationSettings.onServerChange
            ) {
              const newEvent: ActivityEvent = {
                id: crypto.randomUUID(),
                type: 'server_change',
                friendId: friend.id,
                friendName,
                timestamp: new Date(),
                serverName: updates.server.name,
                previousServerName: oldServer,
              };
              state.activityEvents.unshift(newEvent);
            }

            // Keep only the last 100 events to prevent memory issues
            if (state.activityEvents.length > 100) {
              state.activityEvents = state.activityEvents.slice(0, 100);
            }
          }
        }),

      setFriendRefreshing: (friendId, isRefreshing) =>
        set((state) => {
          if (isRefreshing) {
            state.refreshingFriends.add(friendId);
          } else {
            state.refreshingFriends.delete(friendId);
          }
        }),

      setFolderRefreshing: (folderId, isRefreshing) =>
        set((state) => {
          if (isRefreshing) {
            state.refreshingFolders.add(folderId);
          } else {
            state.refreshingFolders.delete(folderId);
          }
        }),

      addFolder: (name) => {
        const folderId = crypto.randomUUID();
        const newFolder: Folder = {
          id: folderId,
          name,
          isExpanded: true,
          notificationSettings: get().defaultNotificationSettings,
          overrideIndividualNotifications: false,
          order: get().folders.length,
        };

        set((state) => {
          state.folders.push(newFolder);
          state.expandedFolders.add(folderId);
        });
      },

      removeFolder: (folderId) =>
        set((state) => {
          // Move all friends from folder to root
          state.friends.forEach((friend) => {
            if (friend.folderId === folderId) {
              friend.folderId = undefined;
            }
          });

          state.folders = state.folders.filter((f) => f.id !== folderId);
          state.expandedFolders.delete(folderId);
        }),

      renameFolder: (folderId, newName) =>
        set((state) => {
          const folder = state.folders.find((f) => f.id === folderId);
          if (folder) {
            folder.name = newName;
          }
        }),

      moveFolder: (folderId, index) =>
        set((state) => {
          const folderIndex = state.folders.findIndex((f) => f.id === folderId);
          if (folderIndex === -1) return;

          // Remove folder from current position
          const [folder] = state.folders.splice(folderIndex, 1);

          // Insert at new position
          state.folders.splice(index, 0, folder);

          // Reassign order values
          state.folders.forEach((f, i) => {
            f.order = i;
          });
        }),

      updateFriendNotifications: (friendId, settings) =>
        set((state) => {
          const friend = state.friends.find((f) => f.id === friendId);
          if (friend) {
            friend.notificationSettings = settings;
          }
        }),

      updateFolderNotifications: (folderId, settings) =>
        set((state) => {
          const folder = state.folders.find((f) => f.id === folderId);
          if (folder) {
            folder.notificationSettings = settings;
            // Apply to all friends in folder only if override is enabled
            if (folder.overrideIndividualNotifications) {
              state.friends.forEach((friend) => {
                if (friend.folderId === folderId) {
                  friend.notificationSettings = { ...settings };
                }
              });
            }
          }
        }),

      updateFolderOverride: (folderId, override) =>
        set((state) => {
          const folder = state.folders.find((f) => f.id === folderId);
          if (folder) {
            folder.overrideIndividualNotifications = override;
            // If enabling override, apply folder settings to all friends
            if (override) {
              state.friends.forEach((friend) => {
                if (friend.folderId === folderId) {
                  friend.notificationSettings = {
                    ...folder.notificationSettings,
                  };
                }
              });
            }
          }
        }),

      // Settings Actions
      setAutoRefreshInterval: (interval) =>
        set((state) => {
          state.autoRefreshInterval = interval;
        }),

      setAutoRefreshEnabled: (enabled) =>
        set((state) => {
          state.autoRefreshEnabled = enabled;
        }),

      setDefaultNotificationSettings: (settings) =>
        set((state) => {
          state.defaultNotificationSettings = settings;
        }),

      setCompactMode: (compact) =>
        set((state) => {
          state.compactMode = compact;
        }),

      setExitBehavior: (behavior) =>
        set((state) => {
          state.exitBehavior = behavior;
        }),

      // Servers Actions
      setServers: (servers) =>
        set((state) => {
          state.servers = servers;
        }),

      setServerRefreshing: (isRefreshing) =>
        set((state) => {
          state.isRefreshingServers = isRefreshing;
        }),

      setServerStats: (stats) =>
        set((state) => {
          state.serverStats = stats;
        }),

      updateLastServerRefresh: () =>
        set((state) => {
          state.lastServerRefresh = Date.now();
        }),

      // Activity Actions
      addActivityEvent: (event) =>
        set((state) => {
          const newEvent: ActivityEvent = {
            ...event,
            id: crypto.randomUUID(),
          };

          // Add to beginning of array (most recent first)
          state.activityEvents.unshift(newEvent);

          // Keep only the last 100 events to prevent memory issues
          if (state.activityEvents.length > 100) {
            state.activityEvents = state.activityEvents.slice(0, 100);
          }
        }),

      removeActivityEvent: (eventId) =>
        set((state) => {
          state.activityEvents = state.activityEvents.filter(
            (event) => event.id !== eventId
          );
        }),

      clearAllActivityEvents: () =>
        set((state) => {
          state.activityEvents = [];
        }),

      // Import/Export Actions
      exportData: async () => {
        const state = get();
        const exportData = ImportExportService.createExportData(
          state.friends,
          state.folders,
          {
            defaultNotificationSettings: state.defaultNotificationSettings,
            autoRefreshInterval: state.autoRefreshInterval,
            autoRefreshEnabled: state.autoRefreshEnabled,
            compactMode: state.compactMode,
            exitBehavior: state.exitBehavior,
            theme: state.theme,
          }
        );
        await ImportExportService.exportToFile(exportData);
      },

      importData: async () => {
        try {
          const importData = await ImportExportService.importFromFile();
          const validation = ImportExportService.validateImportData(importData);

          if (!validation.isValid) {
            throw new Error(
              'Invalid import data: ' + validation.errors.join(', ')
            );
          }

          set((state) => {
            // Clear existing data
            state.friends = [];
            state.folders = [];
            state.expandedFolders.clear();

            // Import folders first
            importData.folders.forEach((folder) => {
              state.folders.push(folder);
              if (folder.isExpanded) {
                state.expandedFolders.add(folder.id);
              }
            });

            // Import friends
            importData.friends.forEach((friend) => {
              state.friends.push({
                ...friend,
                status: 'unknown' as const,
                server: undefined,
                lastSeen: undefined,
              });
            });

            // Import settings
            if (importData.settings) {
              state.defaultNotificationSettings =
                importData.settings.defaultNotificationSettings;
              state.autoRefreshInterval =
                importData.settings.autoRefreshInterval;
              state.autoRefreshEnabled = importData.settings.autoRefreshEnabled;
              state.compactMode = importData.settings.compactMode;
              state.exitBehavior = importData.settings.exitBehavior;
              state.theme = importData.settings.theme;
            }
          });
        } catch (error) {
          throw new Error('Import failed: ' + (error as Error).message);
        }
      },

      createShareCode: async () => {
        const state = get();
        const exportData = ImportExportService.createExportData(
          state.friends,
          state.folders,
          {
            defaultNotificationSettings: state.defaultNotificationSettings,
            autoRefreshInterval: state.autoRefreshInterval,
            autoRefreshEnabled: state.autoRefreshEnabled,
            compactMode: state.compactMode,
            exitBehavior: state.exitBehavior,
            theme: state.theme,
          }
        );

        const shareCode = await ImportExportService.createShareCode(exportData);
        await ImportExportService.copyShareCodeToClipboard(shareCode);
        return shareCode;
      },

      loadFromShareCode: async (shareCode: string) => {
        try {
          const importData =
            await ImportExportService.parseShareCode(shareCode);
          const validation = ImportExportService.validateImportData(importData);

          if (!validation.isValid) {
            throw new Error(
              'Invalid share code data: ' + validation.errors.join(', ')
            );
          }

          set((state) => {
            // Clear existing data
            state.friends = [];
            state.folders = [];
            state.expandedFolders.clear();

            // Import folders first
            importData.folders.forEach((folder) => {
              state.folders.push(folder);
              if (folder.isExpanded) {
                state.expandedFolders.add(folder.id);
              }
            });

            // Import friends
            importData.friends.forEach((friend) => {
              state.friends.push({
                ...friend,
                status: 'unknown' as const,
                server: undefined,
                lastSeen: undefined,
              });
            });

            // Import settings
            if (importData.settings) {
              state.defaultNotificationSettings =
                importData.settings.defaultNotificationSettings;
              state.autoRefreshInterval =
                importData.settings.autoRefreshInterval;
              state.autoRefreshEnabled = importData.settings.autoRefreshEnabled;
              state.compactMode = importData.settings.compactMode;
              state.exitBehavior = importData.settings.exitBehavior;
              state.theme = importData.settings.theme;
            }
          });
        } catch (error) {
          throw new Error(
            'Failed to load share code: ' + (error as Error).message
          );
        }
      },
    })),
    {
      name: 'ddnet-friend-tracker-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        friends: state.friends,
        folders: state.folders,
        autoRefreshInterval: state.autoRefreshInterval,
        autoRefreshEnabled: state.autoRefreshEnabled,
        defaultNotificationSettings: state.defaultNotificationSettings,
        compactMode: state.compactMode,
        exitBehavior: state.exitBehavior,
        theme: state.theme,
        expandedFolders: Array.from(state.expandedFolders),
        activityEvents: state.activityEvents,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && Array.isArray(state.expandedFolders)) {
          state.expandedFolders = new Set(state.expandedFolders);
        }

        // Fix activity events timestamps after rehydration
        if (state && Array.isArray(state.activityEvents)) {
          state.activityEvents = state.activityEvents
            .map((event) => ({
              ...event,
              timestamp: new Date(event.timestamp),
            }))
            .filter((event) => !isNaN(event.timestamp.getTime())); // Remove invalid dates
        }
      },
    }
  )
);
