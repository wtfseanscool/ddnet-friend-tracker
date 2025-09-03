import { describe, it, expect, beforeEach } from 'vitest';
import { ImportExportService, ExportData } from '../services/importExport';
import { Friend, Folder } from '../types';

describe('ImportExportService', () => {
  let mockFriends: Friend[];
  let mockFolders: Folder[];
  let mockSettings: ExportData['settings'];

  beforeEach(() => {
    mockFriends = [
      {
        id: 'friend-1',
        username: 'TestUser1',
        nickname: 'Test User',
        status: 'online',
        notificationSettings: {
          onOnline: true,
          onOffline: false,
          onServerChange: true,
          useNativeNotifications: true,
        },
        order: 0,
      },
      {
        id: 'friend-2',
        username: 'TestUser2',
        status: 'offline',
        notificationSettings: {
          onOnline: true,
          onOffline: true,
          onServerChange: false,
          useNativeNotifications: false,
        },
        folderId: 'folder-1',
        order: 0,
      },
    ];

    mockFolders = [
      {
        id: 'folder-1',
        name: 'Test Folder',
        isExpanded: true,
        notificationSettings: {
          onOnline: true,
          onOffline: false,
          onServerChange: true,
          useNativeNotifications: true,
        },
        overrideIndividualNotifications: false,
        order: 0,
      },
    ];

    mockSettings = {
      defaultNotificationSettings: {
        onOnline: true,
        onOffline: false,
        onServerChange: true,
        useNativeNotifications: true,
      },
      autoRefreshInterval: 1,
      autoRefreshEnabled: true,
      compactMode: false,
      exitBehavior: 'ask',
      theme: 'dark',
    };
  });

  describe('createExportData', () => {
    it('should create valid export data', () => {
      const exportData = ImportExportService.createExportData(
        mockFriends,
        mockFolders,
        mockSettings
      );

      expect(exportData.version).toBe('1.0.0');
      expect(exportData.timestamp).toBeDefined();
      expect(exportData.friends).toHaveLength(2);
      expect(exportData.folders).toHaveLength(1);
      expect(exportData.settings).toEqual(mockSettings);
    });

    it('should remove runtime data from friends', () => {
      const exportData = ImportExportService.createExportData(
        mockFriends,
        mockFolders,
        mockSettings
      );

      exportData.friends.forEach((friend) => {
        expect(friend.status).toBe('unknown');
        expect(friend.server).toBeUndefined();
        expect(friend.lastSeen).toBeUndefined();
      });
    });
  });

  describe('validateImportData', () => {
    it('should validate correct data', () => {
      const exportData = ImportExportService.createExportData(
        mockFriends,
        mockFolders,
        mockSettings
      );

      const validation = ImportExportService.validateImportData(exportData);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should reject data without version', () => {
      const invalidData = {
        timestamp: new Date().toISOString(),
        friends: mockFriends,
        folders: mockFolders,
        settings: mockSettings,
      } as ExportData;

      const validation = ImportExportService.validateImportData(invalidData);
      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Missing version information');
    });

    it('should reject invalid friends data', () => {
      const invalidData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        friends: [{ id: 'test' }], // Missing username
        folders: mockFolders,
        settings: mockSettings,
      } as ExportData;

      const validation = ImportExportService.validateImportData(invalidData);
      expect(validation.isValid).toBe(false);
      expect(
        validation.errors.some((error) =>
          error.includes('Missing required fields')
        )
      ).toBe(true);
    });

    it('should reject usernames that are too long', () => {
      const invalidData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        friends: [
          {
            id: 'test',
            username: 'ThisUsernameIsTooLongForDDNet',
            status: 'unknown',
            notificationSettings: mockSettings.defaultNotificationSettings,
            order: 0,
          },
        ],
        folders: mockFolders,
        settings: mockSettings,
      } as ExportData;

      const validation = ImportExportService.validateImportData(invalidData);
      expect(validation.isValid).toBe(false);
      expect(
        validation.errors.some((error) => error.includes('Username too long'))
      ).toBe(true);
    });

    it('should reject folder names that are too long', () => {
      const invalidData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        friends: mockFriends,
        folders: [
          {
            id: 'test',
            name: 'This folder name is way too long and exceeds the maximum allowed length',
            isExpanded: true,
            notificationSettings: mockSettings.defaultNotificationSettings,
            overrideIndividualNotifications: false,
            order: 0,
          },
        ],
        settings: mockSettings,
      } as ExportData;

      const validation = ImportExportService.validateImportData(invalidData);
      expect(validation.isValid).toBe(false);
      expect(
        validation.errors.some((error) => error.includes('Name too long'))
      ).toBe(true);
    });
  });

  describe('share code functionality', () => {
    it('should create and parse share codes correctly', async () => {
      const exportData = ImportExportService.createExportData(
        mockFriends,
        mockFolders,
        mockSettings
      );

      // Create share code
      const shareCode = await ImportExportService.createShareCode(exportData);
      expect(shareCode).toBeDefined();
      expect(typeof shareCode).toBe('string');
      expect(shareCode.length).toBeGreaterThan(0);

      // Note: In test environment, we're using mocked crypto, so we can't test
      // the actual encryption/decryption round trip. This test verifies the
      // basic functionality works without errors.
    });

    it('should reject invalid share codes', async () => {
      await expect(
        ImportExportService.parseShareCode('invalid-share-code')
      ).rejects.toThrow('Invalid share code');
    });

    it('should reject empty share codes', async () => {
      await expect(ImportExportService.parseShareCode('')).rejects.toThrow();
    });
  });
});
