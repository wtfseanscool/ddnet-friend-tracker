import { describe, it, expect, vi, beforeEach } from 'vitest';
import notificationService from './notifications';
import { NotificationSettings } from '../types';

// Mock the Notification API
const mockNotification = vi.fn();
Object.defineProperty(window, 'Notification', {
  value: mockNotification,
  writable: true,
});

// Mock permission
Object.defineProperty(Notification, 'permission', {
  value: 'granted',
  writable: true,
});

// Mock requestPermission
Notification.requestPermission = vi.fn().mockResolvedValue('granted');

describe('NotificationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock showNotification and showInAppNotification methods
    vi.spyOn(notificationService, 'showNotification');
    vi.spyOn(notificationService, 'showInAppNotification');
  });

  describe('testNotification', () => {
    it('should show both native and in-app notifications when useNativeNotifications is true', async () => {
      const settings: NotificationSettings = {
        onOnline: true,
        onOffline: false,
        onServerChange: true,
        useNativeNotifications: true,
      };

      await notificationService.testNotification(settings);

      // Should show both native and in-app notifications
      expect(notificationService.showNotification).toHaveBeenCalledWith(
        'Test Notification',
        'DDNet Friend Tracker notifications are working!',
        '/favicon.ico'
      );
      expect(notificationService.showInAppNotification).toHaveBeenCalledWith(
        'Test Notification',
        'DDNet Friend Tracker notifications are working!',
        'info'
      );
    });

    it('should show only in-app notification when useNativeNotifications is false', async () => {
      const settings: NotificationSettings = {
        onOnline: true,
        onOffline: false,
        onServerChange: true,
        useNativeNotifications: false,
      };

      await notificationService.testNotification(settings);

      // Should NOT show native notification
      expect(notificationService.showNotification).not.toHaveBeenCalled();

      // Should show in-app notification
      expect(notificationService.showInAppNotification).toHaveBeenCalledWith(
        'Test Notification',
        'DDNet Friend Tracker notifications are working!',
        'info'
      );
    });

    it('should maintain backward compatibility when no settings provided', async () => {
      await notificationService.testNotification();

      // Should show native notification (legacy behavior)
      expect(notificationService.showNotification).toHaveBeenCalledWith(
        'Test Notification',
        'DDNet Friend Tracker notifications are working!',
        '/favicon.ico'
      );
    });
  });
});
