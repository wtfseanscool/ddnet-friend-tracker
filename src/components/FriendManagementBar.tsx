import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  MoonIcon,
  SunIcon,
  ServerIcon,
  ArrowsRightLeftIcon,
} from '@heroicons/react/24/outline';
import { useAppStore } from '../store';
import { useTheme } from '../contexts/ThemeContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiService from '../services/api';
import { validateUsername, sanitizeUsername } from '../utils/textSafety';
import logger from '../utils/logger';
import { ServerBrowser } from './ServerBrowser';
import { ImportExportModal } from './ImportExportModal';

// Form validation schema
const addFriendSchema = z.object({
  username: z
    .string()
    .refine(
      (val) => {
        const validation = validateUsername(val);
        return validation.isValid;
      },
      (val) => {
        const validation = validateUsername(val);
        return { message: validation.error || 'Invalid username' };
      }
    )
    .transform((val) => sanitizeUsername(val)),
});

type AddFriendForm = z.infer<typeof addFriendSchema>;

interface FriendManagementBarProps {
  onRefreshAll: () => Promise<void>;
  isRefreshing: boolean;
}

const FriendManagementBar: React.FC<FriendManagementBarProps> = ({
  onRefreshAll,
  isRefreshing,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showServerBrowser, setShowServerBrowser] = useState(false);
  const queryClient = useQueryClient();
  const { setTheme, isDark } = useTheme();

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const {
    friends,
    addFriend,
    updateFriendStatus,
    autoRefreshEnabled,
    autoRefreshInterval,
    setAutoRefreshEnabled,
    setAutoRefreshInterval,
    isImportExportModalOpen,
    setImportExportModalOpen,
  } = useAppStore();

  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AddFriendForm>({
    resolver: zodResolver(addFriendSchema),
    mode: 'onSubmit', // Only validate on submit, not on change
    reValidateMode: 'onSubmit', // Only re-validate on submit
  });

  // Add friend mutation
  const addFriendMutation = useMutation({
    mutationFn: async (username: string) => {
      // Check if friend already exists
      const existingFriend = friends.find(
        (f) => f.username.toLowerCase() === username.toLowerCase()
      );

      if (existingFriend) {
        throw new Error('Friend already exists in your list');
      }

      // Add friend to store and get the friend ID
      const friendId = await addFriend(username);

      // Fetch initial status
      const statusData = await apiService.getFriendStatus(username);

      // Update friend status with fetched data
      updateFriendStatus(friendId, {
        status: statusData.online ? 'online' : 'offline',
        server: statusData.server
          ? {
              name: statusData.server.name,
              playerCount: statusData.server.players,
              maxPlayers: statusData.server.maxPlayers,
              gameType: statusData.server.gameType,
              isKOG:
                statusData.server.gameType.toLowerCase().includes('kog') ||
                statusData.server.name.toLowerCase().includes('kog'),
            }
          : undefined,
        lastSeen: statusData.lastSeen
          ? new Date(statusData.lastSeen)
          : undefined,
      });

      return { friendId, statusData };
    },
    onSuccess: () => {
      reset();
      clearErrors(); // Clear any existing errors
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      // Auto-focus back to input for adding more friends
      setTimeout(() => {
        setFocus('username');
      }, 100);
    },
    onError: (error) => {
      logger.error('Failed to add friend:', error);
      // Auto-focus back to input after error for easy retry
      setTimeout(() => {
        setFocus('username');
      }, 100);
    },
  });

  const onSubmit = (data: AddFriendForm) => {
    addFriendMutation.mutate(data.username.trim());
  };

  const refreshIntervalOptions = [
    { value: 0.5, label: '30 seconds' },
    { value: 1, label: '1 minute' },
    { value: 2, label: '2 minutes' },
    { value: 5, label: '5 minutes' },
    { value: 10, label: '10 minutes' },
  ];

  return (
    <div className="bg-white dark:bg-dark-surface-primary border-b border-ddnet-gray-200 dark:border-dark-border-primary shadow-sm">
      <div className="px-4 py-3">
        {/* Main Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 flex-1">
            {/* Add Friend Form */}
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="flex items-center space-x-2"
            >
              <div className="relative">
                <input
                  {...register('username')}
                  type="text"
                  placeholder="Add friend username..."
                  maxLength={15}
                  className="w-64 px-3 py-2 border border-ddnet-gray-300 dark:border-dark-border-primary rounded-md bg-white dark:bg-dark-surface-secondary text-ddnet-gray-900 dark:text-dark-text-primary placeholder-ddnet-gray-500 dark:placeholder-dark-text-tertiary focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:border-transparent"
                  disabled={isSubmitting || addFriendMutation.isPending}
                  onBlur={() => {
                    // Clear errors when user clicks outside the input
                    clearErrors('username');
                    // Also clear mutation errors for consistent behavior
                    if (addFriendMutation.error) {
                      addFriendMutation.reset();
                    }
                  }}
                  onChange={(e) => {
                    // Call the original onChange from register
                    const { onChange } = register('username');
                    onChange(e);

                    // Clear errors when user starts typing
                    if (errors.username) {
                      clearErrors('username');
                    }
                    if (addFriendMutation.error) {
                      addFriendMutation.reset();
                    }
                  }}
                />
                {errors.username && (
                  <div className="absolute top-full left-0 mt-2 text-xs text-ddnet-danger z-20 bg-white dark:bg-dark-surface-primary px-2 py-1 rounded shadow-md border border-ddnet-danger/20 dark:border-ddnet-danger/30">
                    {errors.username.message}
                  </div>
                )}
                {addFriendMutation.error && (
                  <div className="absolute top-full left-0 mt-2 text-xs text-ddnet-danger z-20 bg-white dark:bg-dark-surface-primary px-2 py-1 rounded shadow-md border border-ddnet-danger/20 dark:border-ddnet-danger/30">
                    {addFriendMutation.error.message}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || addFriendMutation.isPending}
                className="px-4 py-2 bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-dark-bg-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {addFriendMutation.isPending ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Add'
                )}
              </button>
            </form>

            {/* Friend Count */}
            <div className="text-sm text-ddnet-gray-600 dark:text-dark-text-secondary">
              {friends.length} friend{friends.length !== 1 ? 's' : ''}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            {/* Import/Export Button */}
            <button
              onClick={() => setImportExportModalOpen(true)}
              className="flex items-center space-x-2 px-3 py-2 text-ddnet-gray-600 dark:text-dark-text-secondary hover:text-ddnet-gray-900 dark:hover:text-dark-text-primary rounded-md hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover transition-colors"
              title="Import/Export Friends"
            >
              <ArrowsRightLeftIcon className="w-4 h-4" />
              <span className="text-sm">Import/Export</span>
            </button>

            {/* Server Browser Button */}
            <button
              onClick={() => setShowServerBrowser(true)}
              className="flex items-center space-x-2 px-3 py-2 text-ddnet-gray-600 dark:text-dark-text-secondary hover:text-ddnet-gray-900 dark:hover:text-dark-text-primary rounded-md hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover transition-colors"
              title="Browse DDNet Servers"
            >
              <ServerIcon className="w-4 h-4" />
              <span className="text-sm">Servers</span>
            </button>

            {/* Theme Toggle with Smooth Animation */}
            <button
              onClick={toggleTheme}
              className="theme-toggle relative p-2 text-ddnet-gray-600 dark:text-dark-text-secondary hover:text-ddnet-gray-900 dark:hover:text-dark-text-primary rounded-md hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover transition-all duration-300 overflow-hidden"
              title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            >
              <div className="theme-icon-container relative w-5 h-5">
                {/* Sun Icon - Shows in dark mode (click to go to light) */}
                <SunIcon
                  className={`theme-icon absolute inset-0 w-5 h-5 transition-all duration-500 ease-in-out transform ${
                    isDark
                      ? 'opacity-100 rotate-0 scale-100'
                      : 'opacity-0 rotate-90 scale-0'
                  }`}
                />
                {/* Moon Icon - Shows in light mode (click to go to dark) */}
                <MoonIcon
                  className={`theme-icon absolute inset-0 w-5 h-5 transition-all duration-500 ease-in-out transform ${
                    isDark
                      ? 'opacity-0 -rotate-90 scale-0'
                      : 'opacity-100 rotate-0 scale-100'
                  }`}
                />
              </div>
            </button>

            {/* Refresh All Button */}
            <button
              onClick={onRefreshAll}
              disabled={isRefreshing}
              className="flex items-center space-x-2 px-3 py-2 bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-dark-bg-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
              <span>Refresh All</span>
            </button>

            {/* Settings Toggle */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-2 text-dark-text-secondary dark:text-dark-text-secondary hover:text-dark-text-primary dark:hover:text-dark-text-primary rounded-md hover:bg-dark-surface-hover dark:hover:bg-dark-surface-hover transition-colors"
            >
              <svg
                className={`w-5 h-5 transform transition-transform ${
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
            </button>
          </div>
        </div>

        {/* Expanded Settings */}
        {isExpanded && (
          <div className="mt-4 pt-4 border-t border-ddnet-gray-200 dark:border-dark-border-primary">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                {/* Auto Refresh Toggle */}
                <div className="flex items-center space-x-2">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoRefreshEnabled}
                      onChange={(e) => setAutoRefreshEnabled(e.target.checked)}
                      className="sr-only"
                    />
                    <div
                      className={`relative w-10 h-6 rounded-full transition-colors ${
                        autoRefreshEnabled
                          ? 'bg-dark-accent-primary'
                          : 'bg-ddnet-gray-300 dark:bg-dark-surface-secondary'
                      }`}
                    >
                      <div
                        className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                          autoRefreshEnabled ? 'translate-x-4' : ''
                        }`}
                      />
                    </div>
                  </label>
                  <span className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary">
                    Auto-refresh
                  </span>
                </div>

                {/* Refresh Interval - Always reserve space */}
                <div className="flex items-center space-x-2 min-w-[140px]">
                  {autoRefreshEnabled ? (
                    <>
                      <span className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary">
                        Every
                      </span>
                      <select
                        value={autoRefreshInterval}
                        onChange={(e) =>
                          setAutoRefreshInterval(Number(e.target.value))
                        }
                        className="px-2 py-1 text-sm border border-ddnet-gray-300 dark:border-dark-border-primary rounded bg-white dark:bg-dark-surface-secondary text-ddnet-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-dark-accent-primary"
                      >
                        {refreshIntervalOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    // Reserve space when disabled to prevent layout shift
                    <div className="opacity-0 pointer-events-none">
                      <span className="text-sm">Every</span>
                      <select className="px-2 py-1 text-sm border rounded ml-2">
                        <option>1 minute</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Server Browser Modal */}
      {showServerBrowser && (
        <ServerBrowser onClose={() => setShowServerBrowser(false)} />
      )}

      {/* Import/Export Modal */}
      <ImportExportModal
        isOpen={isImportExportModalOpen}
        onClose={() => setImportExportModalOpen(false)}
      />
    </div>
  );
};

export default FriendManagementBar;
