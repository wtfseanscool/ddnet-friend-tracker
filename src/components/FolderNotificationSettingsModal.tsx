import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store';
import { NotificationSettings } from '../types';
import notificationService from '../services/notifications';
import { displayUsername } from '../utils/textSafety';

interface FolderNotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  folderId: string;
}

export const FolderNotificationSettingsModal: React.FC<
  FolderNotificationSettingsModalProps
> = ({ isOpen, onClose, folderId }) => {
  const { folders, friends, updateFolderNotifications, updateFolderOverride } =
    useAppStore();
  const folder = folders.find((f) => f.id === folderId);
  const folderFriends = friends.filter((f) => f.folderId === folderId);

  const [settings, setSettings] = useState<NotificationSettings>({
    onOnline: true,
    onOffline: false,
    onServerChange: true,
    useNativeNotifications: true,
  });

  const [overrideIndividual, setOverrideIndividual] = useState(false);

  useEffect(() => {
    if (folder && isOpen) {
      setSettings(folder.notificationSettings);
      setOverrideIndividual(folder.overrideIndividualNotifications);
    }
  }, [folder, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (folder) {
      updateFolderOverride(folderId, overrideIndividual);
      updateFolderNotifications(folderId, settings);
      onClose();
    }
  };

  const handleTestNotification = async () => {
    if (!folder) return;

    // Use the test notification method with current settings to match real notification behavior
    await notificationService.testNotification(settings);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen || !folder) return null;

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
          Folder Notification Settings
        </h2>

        <div className="mb-4">
          <p className="text-sm text-gray-600 dark:text-dark-text-secondary">
            Configure notifications for{' '}
            <span className="font-medium">"{folder.name}"</span> folder
          </p>
          <p className="text-xs text-gray-500 dark:text-dark-text-tertiary mt-1">
            These settings will apply to all {folderFriends.length} friend
            {folderFriends.length !== 1 ? 's' : ''} in this folder
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 mb-6">
            {/* Master Override Toggle */}
            <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-800">
              <div>
                <label className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Override Individual Settings
                </label>
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  When enabled, all friends in this folder will use these
                  settings instead of their individual preferences
                </p>
              </div>
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={overrideIndividual}
                  onChange={(e) => setOverrideIndividual(e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={`relative w-10 h-6 rounded-full transition-colors ${
                    overrideIndividual
                      ? 'bg-blue-600'
                      : 'bg-gray-300 dark:bg-dark-surface-secondary'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      overrideIndividual ? 'translate-x-4' : ''
                    }`}
                  />
                </div>
              </label>
            </div>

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
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.useNativeNotifications}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      useNativeNotifications: e.target.checked,
                    }))
                  }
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
                  Friends Come Online
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Notify when friends in this folder go online
                </p>
              </div>
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.onOnline}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onOnline: e.target.checked,
                    }))
                  }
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
                  Friends Go Offline
                </label>
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
                  Notify when friends in this folder go offline
                </p>
              </div>
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.onOffline}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onOffline: e.target.checked,
                    }))
                  }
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
                  Notify when friends in this folder change servers
                </p>
              </div>
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.onServerChange}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      onServerChange: e.target.checked,
                    }))
                  }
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

          {/* Affected Friends List */}
          {folderFriends.length > 0 && (
            <div className="mb-6 p-3 bg-gray-50 dark:bg-dark-surface-secondary rounded-md border dark:border-dark-border-primary">
              <h4 className="text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2">
                {overrideIndividual
                  ? 'Friends Using These Settings'
                  : 'Friends in This Folder'}{' '}
                ({folderFriends.length})
              </h4>
              {overrideIndividual && (
                <p className="text-xs text-gray-500 dark:text-dark-text-tertiary mb-2">
                  These friends will use the folder settings instead of their
                  individual preferences
                </p>
              )}
              <div className="flex flex-wrap gap-1">
                {folderFriends.slice(0, 6).map((friend) => (
                  <span
                    key={friend.id}
                    className={`inline-block px-2 py-1 text-xs rounded border ${
                      overrideIndividual
                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                        : 'bg-white dark:bg-dark-surface-primary text-gray-600 dark:text-dark-text-tertiary border-gray-200 dark:border-dark-border-primary'
                    }`}
                  >
                    {friend.nickname || displayUsername(friend.username)}
                  </span>
                ))}
                {folderFriends.length > 6 && (
                  <span className="inline-block px-2 py-1 text-xs text-gray-500 dark:text-dark-text-tertiary">
                    +{folderFriends.length - 6} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Test Notification Button */}
          <div className="mb-6">
            <button
              type="button"
              onClick={handleTestNotification}
              className="w-full px-4 py-2 text-sm bg-gray-100 dark:bg-dark-surface-secondary text-gray-700 dark:text-dark-text-secondary rounded-md hover:bg-gray-200 dark:hover:bg-dark-surface-hover transition-colors border dark:border-dark-border-primary"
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
              className="px-4 py-2 bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover transition-colors"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
