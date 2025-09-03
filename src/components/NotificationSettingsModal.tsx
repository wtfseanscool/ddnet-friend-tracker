import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store';
import { NotificationSettings } from '../types';
import notificationService from '../services/notifications';
import { displayUsername } from '../utils/textSafety';
import logger from '../utils/logger';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  friendId: string;
}

export const NotificationSettingsModal: React.FC<
  NotificationSettingsModalProps
> = ({ isOpen, onClose, friendId }) => {
  const { friends, folders, updateFriendNotifications } = useAppStore();
  const friend = friends.find((f) => f.id === friendId);
  const folder = friend?.folderId
    ? folders.find((f) => f.id === friend.folderId)
    : null;
  const isControlledByFolder = folder?.overrideIndividualNotifications ?? false;

  const [settings, setSettings] = useState<NotificationSettings>({
    onOnline: true,
    onOffline: false,
    onServerChange: true,
    useNativeNotifications: true,
  });

  useEffect(() => {
    if (friend && isOpen) {
      setSettings(friend.notificationSettings);
    }
  }, [friend, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (friend) {
      updateFriendNotifications(friendId, settings);
      onClose();
    }
  };

  const handleTestNotification = async () => {
    if (!friend) {
      logger.log('❌ No friend found for test notification');
      return;
    }

    logger.log('🔔 Testing notification for friend:', friend);

    // Use the test notification method with current settings to match real notification behavior
    await notificationService.testNotification(settings);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen || !friend) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 dark:bg-black dark:bg-opacity-70 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-dark-surface-primary rounded-lg p-6 w-96 max-w-full mx-4 border dark:border-dark-border-primary shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-dark-text-primary">
          Notification Settings
        </h2>

        <div className="mb-4">
          <p className="text-sm text-gray-600 dark:text-dark-text-secondary">
            Configure notifications for{' '}
            <span className="font-medium">
              {friend.nickname || displayUsername(friend.username)}
            </span>
          </p>

          {isControlledByFolder && folder && (
            <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-md border border-amber-200 dark:border-amber-800">
              <div className="flex items-start">
                <svg
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 mr-2 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div>
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    Controlled by Folder
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    This friend's notification settings are managed by the "
                    {folder.name}" folder. To change these settings, modify the
                    folder's notification preferences.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 mb-6">
            {/* Native Notifications Toggle */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-dark-text-secondary">
                  Use Native Notifications
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Show system notifications instead of in-app only
                </p>
              </div>
              <label
                className={`flex items-center ${isControlledByFolder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  checked={settings.useNativeNotifications}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      useNativeNotifications: e.target.checked,
                    }))
                  }
                  disabled={isControlledByFolder}
                  className="sr-only"
                />
                <div
                  className={`relative w-10 h-6 rounded-full transition-colors ${
                    settings.useNativeNotifications
                      ? 'bg-dark-accent-primary'
                      : 'bg-gray-300 dark:bg-dark-surface-secondary'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      settings.useNativeNotifications ? 'translate-x-4' : ''
                    }`}
                  />
                </div>
              </label>
            </div>

            {/* Online Notifications */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-dark-text-secondary">
                  Friend Comes Online
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Notify when this friend goes online
                </p>
              </div>
              <label
                className={`flex items-center ${isControlledByFolder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  checked={settings.onOnline}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onOnline: e.target.checked,
                    }))
                  }
                  disabled={isControlledByFolder}
                  className="sr-only"
                />
                <div
                  className={`relative w-10 h-6 rounded-full transition-colors ${
                    settings.onOnline
                      ? 'bg-dark-accent-primary'
                      : 'bg-gray-300 dark:bg-dark-surface-secondary'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      settings.onOnline ? 'translate-x-4' : ''
                    }`}
                  />
                </div>
              </label>
            </div>

            {/* Offline Notifications */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-dark-text-secondary">
                  Friend Goes Offline
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Notify when this friend goes offline
                </p>
              </div>
              <label
                className={`flex items-center ${isControlledByFolder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  checked={settings.onOffline}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onOffline: e.target.checked,
                    }))
                  }
                  disabled={isControlledByFolder}
                  className="sr-only"
                />
                <div
                  className={`relative w-10 h-6 rounded-full transition-colors ${
                    settings.onOffline
                      ? 'bg-dark-accent-primary'
                      : 'bg-gray-300 dark:bg-dark-surface-secondary'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      settings.onOffline ? 'translate-x-4' : ''
                    }`}
                  />
                </div>
              </label>
            </div>

            {/* Server Change Notifications */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-dark-text-secondary">
                  Server Changes
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Notify when this friend changes servers
                </p>
              </div>
              <label
                className={`flex items-center ${isControlledByFolder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  checked={settings.onServerChange}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onServerChange: e.target.checked,
                    }))
                  }
                  disabled={isControlledByFolder}
                  className="sr-only"
                />
                <div
                  className={`relative w-10 h-6 rounded-full transition-colors ${
                    settings.onServerChange
                      ? 'bg-dark-accent-primary'
                      : 'bg-gray-300 dark:bg-dark-surface-secondary'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      settings.onServerChange ? 'translate-x-4' : ''
                    }`}
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Test Notification Button */}
          <div className="mb-6">
            <button
              type="button"
              onClick={handleTestNotification}
              disabled={isControlledByFolder}
              className={`w-full px-4 py-2 text-sm rounded-md transition-colors border dark:border-dark-border-primary ${
                isControlledByFolder
                  ? 'bg-gray-50 dark:bg-dark-surface-tertiary text-gray-400 dark:text-dark-text-disabled cursor-not-allowed'
                  : 'bg-gray-100 dark:bg-dark-surface-secondary text-gray-700 dark:text-dark-text-secondary hover:bg-gray-200 dark:hover:bg-dark-surface-hover'
              }`}
            >
              Test Notification
            </button>
          </div>

          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 dark:text-dark-text-tertiary hover:text-gray-800 dark:hover:text-dark-text-secondary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isControlledByFolder}
              className={`px-4 py-2 rounded-md transition-colors ${
                isControlledByFolder
                  ? 'bg-gray-300 dark:bg-dark-surface-tertiary text-gray-500 dark:text-dark-text-disabled cursor-not-allowed'
                  : 'bg-dark-accent-primary text-white hover:bg-dark-accent-hover'
              }`}
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
