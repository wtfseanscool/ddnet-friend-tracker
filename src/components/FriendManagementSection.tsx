import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../store';
import apiService from '../services/api';
import { validateUsername, sanitizeUsername } from '../utils/textSafety';
import logger from '../utils/logger';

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

interface FriendManagementSectionProps {
  isRefreshing: boolean;
  onRefreshAll: () => Promise<void>;
}

export const FriendManagementSection: React.FC<
  FriendManagementSectionProps
> = ({ isRefreshing, onRefreshAll }) => {
  const queryClient = useQueryClient();
  const { friends, addFriend, updateFriendStatus } = useAppStore();

  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AddFriendForm>({
    resolver: zodResolver(addFriendSchema),
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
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
      clearErrors();
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      setTimeout(() => {
        setFocus('username');
      }, 100);
    },
    onError: (error) => {
      logger.error('Failed to add friend:', error);
      setTimeout(() => {
        setFocus('username');
      }, 100);
    },
  });

  const onSubmit = (data: AddFriendForm) => {
    addFriendMutation.mutate(data.username.trim());
  };

  return (
    <div className="space-y-3">
      {/* Header with Friends title and count */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-white">
          Friends
        </h2>
        <div className="text-sm text-ddnet-gray-600 dark:text-dark-text-secondary">
          {friends.length} friend{friends.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Add Friend Form with Refresh Button */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex items-center space-x-2"
      >
        <div className="relative flex-1">
          <input
            {...register('username')}
            type="text"
            placeholder="Add friend username..."
            maxLength={15}
            className="w-full px-3 py-2 text-sm border border-ddnet-gray-300 dark:border-dark-border-primary rounded-md bg-white dark:bg-dark-surface-secondary text-ddnet-gray-900 dark:text-dark-text-primary placeholder-ddnet-gray-500 dark:placeholder-dark-text-tertiary focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:border-transparent"
            disabled={isSubmitting || addFriendMutation.isPending}
            onBlur={() => {
              clearErrors('username');
              if (addFriendMutation.error) {
                addFriendMutation.reset();
              }
            }}
            onChange={(e) => {
              const { onChange } = register('username');
              onChange(e);
              if (errors.username) {
                clearErrors('username');
              }
              if (addFriendMutation.error) {
                addFriendMutation.reset();
              }
            }}
          />
          {errors.username && (
            <div className="absolute top-full left-0 mt-1 text-xs text-ddnet-danger z-20 bg-white dark:bg-dark-surface-primary px-2 py-1 rounded shadow-md border border-ddnet-danger/20 dark:border-ddnet-danger/30">
              {errors.username.message}
            </div>
          )}
          {addFriendMutation.error && (
            <div className="absolute top-full left-0 mt-1 text-xs text-ddnet-danger z-20 bg-white dark:bg-dark-surface-primary px-2 py-1 rounded shadow-md border border-ddnet-danger/20 dark:border-ddnet-danger/30">
              {addFriendMutation.error.message}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || addFriendMutation.isPending}
          className="px-3 py-2 text-sm bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-dark-bg-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {addFriendMutation.isPending ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            'Add'
          )}
        </button>

        <button
          onClick={onRefreshAll}
          disabled={isRefreshing}
          className="flex items-center space-x-1 px-3 py-2 text-sm bg-dark-accent-primary text-white rounded-md hover:bg-dark-accent-hover focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-dark-bg-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          type="button"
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
          <span>Refresh</span>
        </button>
      </form>
    </div>
  );
};
