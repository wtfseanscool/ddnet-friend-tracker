import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../store';

describe('App Store', () => {
  beforeEach(() => {
    // Reset store state before each test
    useAppStore.setState({
      friends: [],
      folders: [],
      selectedFriendId: undefined,
      expandedFolders: new Set(),
      isAddFriendModalOpen: false,
      theme: 'system',
      autoRefreshInterval: 1,
      autoRefreshEnabled: true,
      defaultNotificationSettings: {
        onOnline: true,
        onOffline: false,
        onServerChange: true,
        useNativeNotifications: true,
      },
      compactMode: false,
    });
  });

  describe('Friend Management', () => {
    it('should add a friend', async () => {
      const { addFriend } = useAppStore.getState();

      await addFriend('testuser');

      const updatedState = useAppStore.getState();
      expect(updatedState.friends).toHaveLength(1);
      expect(updatedState.friends[0].username).toBe('testuser');
      expect(updatedState.friends[0].status).toBe('unknown');
    });

    it('should remove a friend', () => {
      const { addFriend, removeFriend } = useAppStore.getState();

      // Add a friend first
      addFriend('testuser');
      const friendId = useAppStore.getState().friends[0].id;

      // Remove the friend
      removeFriend(friendId);

      const updatedState = useAppStore.getState();
      expect(updatedState.friends).toHaveLength(0);
    });

    it('should update friend status', () => {
      const { addFriend, updateFriendStatus } = useAppStore.getState();

      // Add a friend first
      addFriend('testuser');
      const friendId = useAppStore.getState().friends[0].id;

      // Update friend status
      updateFriendStatus(friendId, {
        status: 'online',
        server: {
          name: 'Test Server',
          playerCount: 10,
          maxPlayers: 64,
          gameType: 'DDraceNetwork',
          isKOG: false,
        },
      });

      const updatedState = useAppStore.getState();
      expect(updatedState.friends[0].status).toBe('online');
      expect(updatedState.friends[0].server?.name).toBe('Test Server');
    });

    it('should move friend to folder', () => {
      const { addFriend, addFolder, moveFriend } = useAppStore.getState();

      // Add a friend and folder
      addFriend('testuser');
      addFolder('Test Folder');

      const state = useAppStore.getState();
      const friendId = state.friends[0].id;
      const folderId = state.folders[0].id;

      // Move friend to folder
      moveFriend(friendId, folderId);

      const updatedState = useAppStore.getState();
      expect(updatedState.friends[0].folderId).toBe(folderId);
    });
  });

  describe('Folder Management', () => {
    it('should add a folder', () => {
      const { addFolder } = useAppStore.getState();

      addFolder('Test Folder');

      const updatedState = useAppStore.getState();
      expect(updatedState.folders).toHaveLength(1);
      expect(updatedState.folders[0].name).toBe('Test Folder');
      expect(updatedState.folders[0].isExpanded).toBe(true);
    });

    it('should remove a folder and move friends to root', () => {
      const { addFriend, addFolder, moveFriend, removeFolder } =
        useAppStore.getState();

      // Add friend and folder
      addFriend('testuser');
      addFolder('Test Folder');

      const state = useAppStore.getState();
      const friendId = state.friends[0].id;
      const folderId = state.folders[0].id;

      // Move friend to folder
      moveFriend(friendId, folderId);

      // Remove folder
      removeFolder(folderId);

      const updatedState = useAppStore.getState();
      expect(updatedState.folders).toHaveLength(0);
      expect(updatedState.friends[0].folderId).toBeUndefined();
    });

    it('should rename a folder', () => {
      const { addFolder, renameFolder } = useAppStore.getState();

      addFolder('Old Name');
      const folderId = useAppStore.getState().folders[0].id;

      renameFolder(folderId, 'New Name');

      const updatedState = useAppStore.getState();
      expect(updatedState.folders[0].name).toBe('New Name');
    });
  });

  describe('UI State', () => {
    it('should set selected friend', () => {
      const { addFriend, setSelectedFriend } = useAppStore.getState();

      addFriend('testuser');
      const friendId = useAppStore.getState().friends[0].id;

      setSelectedFriend(friendId);

      const updatedState = useAppStore.getState();
      expect(updatedState.selectedFriendId).toBe(friendId);
    });

    it('should toggle folder expanded state', () => {
      const { addFolder, toggleFolderExpanded } = useAppStore.getState();

      addFolder('Test Folder');
      const folderId = useAppStore.getState().folders[0].id;

      // Initially expanded
      expect(useAppStore.getState().expandedFolders.has(folderId)).toBe(true);

      // Toggle to collapsed
      toggleFolderExpanded(folderId);
      expect(useAppStore.getState().expandedFolders.has(folderId)).toBe(false);

      // Toggle back to expanded
      toggleFolderExpanded(folderId);
      expect(useAppStore.getState().expandedFolders.has(folderId)).toBe(true);
    });

    it('should set theme', () => {
      const { setTheme } = useAppStore.getState();

      setTheme('dark');

      const updatedState = useAppStore.getState();
      expect(updatedState.theme).toBe('dark');
    });
  });

  describe('Settings', () => {
    it('should update auto-refresh settings', () => {
      const { setAutoRefreshEnabled, setAutoRefreshInterval } =
        useAppStore.getState();

      setAutoRefreshEnabled(false);
      setAutoRefreshInterval(5);

      const updatedState = useAppStore.getState();
      expect(updatedState.autoRefreshEnabled).toBe(false);
      expect(updatedState.autoRefreshInterval).toBe(5);
    });

    it('should update default notification settings', () => {
      const { setDefaultNotificationSettings } = useAppStore.getState();

      const newSettings = {
        onOnline: false,
        onOffline: true,
        onServerChange: false,
        useNativeNotifications: false,
      };

      setDefaultNotificationSettings(newSettings);

      const updatedState = useAppStore.getState();
      expect(updatedState.defaultNotificationSettings).toEqual(newSettings);
    });

    it('should set compact mode', () => {
      const { setCompactMode } = useAppStore.getState();

      setCompactMode(true);

      const updatedState = useAppStore.getState();
      expect(updatedState.compactMode).toBe(true);
    });
  });
});
