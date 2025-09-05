import { useState } from 'react';
import { Dialog } from '@headlessui/react';
import { XMarkIcon, UserPlusIcon, UserIcon } from '@heroicons/react/24/outline';
import { ParsedServer } from '../types';
import { useAppStore } from '../store';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiService from '../services/api';
import { validateUsername, sanitizeUsername } from '../utils/textSafety';
import logger from '../utils/logger';

interface PlayerListModalProps {
  server: ParsedServer;
  onClose: () => void;
}

export function PlayerListModal({ server, onClose }: PlayerListModalProps) {
  const { friends, addFriend, updateFriendStatus } = useAppStore();
  const queryClient = useQueryClient();
  const [addingPlayers, setAddingPlayers] = useState<Set<string>>(new Set());

  // Get existing friend usernames for comparison
  const existingFriends = new Set(friends.map((f) => f.username.toLowerCase()));

  // Add friend mutation
  const addFriendMutation = useMutation({
    mutationFn: async (username: string) => {
      // Validate username
      const validation = validateUsername(username);
      if (!validation.isValid) {
        throw new Error(validation.error || 'Invalid username');
      }

      const sanitizedUsername = sanitizeUsername(username);

      // Check if friend already exists
      if (existingFriends.has(sanitizedUsername.toLowerCase())) {
        throw new Error('Friend already exists in your list');
      }

      // Add friend to store and get the friend ID
      const friendId = await addFriend(sanitizedUsername);

      // Fetch initial status
      const statusData = await apiService.getFriendStatus(sanitizedUsername);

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
    onSuccess: (_, username) => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      setAddingPlayers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(username);
        return newSet;
      });
    },
    onError: (error, username) => {
      logger.error('Failed to add friend:', error);
      setAddingPlayers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(username);
        return newSet;
      });
    },
  });

  const handleAddFriend = (username: string) => {
    setAddingPlayers((prev) => new Set(prev).add(username));
    addFriendMutation.mutate(username);
  };

  const isPlayerFriend = (playerName: string) => {
    return existingFriends.has(playerName.toLowerCase());
  };

  const isAddingPlayer = (playerName: string) => {
    return addingPlayers.has(playerName);
  };

  const getLocationFlag = (server: ParsedServer) => {
    const name = server.name.toLowerCase();

    // Specific country detection
    if (name.includes('bra') || name.includes('brazil')) return '🇧🇷';
    if (name.includes('arg') || name.includes('argentina')) return '🇦🇷';
    if (name.includes('chl') || name.includes('chile')) return '🇨🇱';
    if (name.includes('ger') || name.includes('germany')) return '🇩🇪';
    if (name.includes('fra') || name.includes('france')) return '🇫🇷';
    if (name.includes('pol') || name.includes('poland')) return '🇵🇱';
    if (name.includes('rus') || name.includes('russia')) return '🇷🇺';
    if (name.includes('tur') || name.includes('turkey')) return '🇹🇷';
    if (name.includes('sgp') || name.includes('singapore')) return '🇸🇬';
    if (name.includes('chn') || name.includes('china')) return '🇨🇳';
    if (name.includes('jpn') || name.includes('japan')) return '🇯🇵';
    if (name.includes('kor') || name.includes('korea')) return '🇰🇷';
    if (name.includes('ind') || name.includes('india')) return '🇮🇳';
    if (name.includes('bahrain')) return '🇧🇭';
    if (name.includes('usa') || name.includes('america')) return '🇺🇸';
    if (name.includes('can') || name.includes('canada')) return '🇨🇦';
    if (name.includes('aus') || name.includes('australia')) return '🇦🇺';

    // Fall back to region-based flags
    const region = server.location.split(':')[0];
    const regionFlags: Record<string, string> = {
      usa: '🇺🇸',
      eu: '🇪🇺',
      as: '🌏',
      sa: '🇧🇷',
      au: '🇦🇺',
      af: '🌍',
    };

    return regionFlags[region] || '🌐';
  };

  return (
    <Dialog open={true} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="bg-white dark:bg-dark-surface-primary rounded-lg shadow-xl w-full max-w-2xl h-[80vh] flex flex-col mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border-primary flex-shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="text-2xl flex-shrink-0">
                {getLocationFlag(server)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-dark-text-primary truncate">
                  {server.name}
                </h2>
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-dark-text-secondary flex-wrap">
                  <span className="truncate">{server.gameType}</span>
                  <span>•</span>
                  <span className="truncate">{server.mapName}</span>
                  <span>•</span>
                  <span className="whitespace-nowrap">
                    {server.playerCount}/{server.maxPlayers} players
                  </span>
                  {server.isKOG && (
                    <>
                      <span>•</span>
                      <span className="px-1.5 py-0.5 text-xs font-medium bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded whitespace-nowrap">
                        KOG
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 dark:text-dark-text-secondary dark:hover:text-dark-text-primary flex-shrink-0 ml-2"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Player List */}
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="px-4 py-2 border-b border-gray-100 dark:border-dark-border-primary flex-shrink-0">
              <div className="text-sm text-gray-600 dark:text-dark-text-secondary">
                {server.connectedPlayers.length} player
                {server.connectedPlayers.length !== 1 ? 's' : ''} online:
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {server.connectedPlayers.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-dark-text-secondary">
                  <UserIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No players currently connected</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {server.connectedPlayers.map((playerName, index) => (
                    <div
                      key={`${playerName}-${index}`}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-dark-surface-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-dark-surface-hover transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <UserIcon className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <span className="font-medium text-gray-900 dark:text-dark-text-primary truncate">
                          {playerName}
                        </span>
                        {isPlayerFriend(playerName) && (
                          <span className="px-2 py-1 text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded whitespace-nowrap">
                            Friend
                          </span>
                        )}
                      </div>

                      {!isPlayerFriend(playerName) && (
                        <button
                          onClick={() => handleAddFriend(playerName)}
                          disabled={isAddingPlayer(playerName)}
                          className="flex items-center gap-2 px-3 py-1.5 text-sm bg-dark-accent-primary hover:bg-dark-accent-hover disabled:opacity-50 text-white rounded-md transition-colors disabled:cursor-not-allowed flex-shrink-0 ml-2"
                          title={`Add ${playerName} as friend`}
                        >
                          {isAddingPlayer(playerName) ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <UserPlusIcon className="w-4 h-4" />
                          )}
                          <span className="hidden sm:inline">
                            {isAddingPlayer(playerName)
                              ? 'Adding...'
                              : 'Add Friend'}
                          </span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-200 dark:border-dark-border-primary flex-shrink-0">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 text-sm text-gray-600 dark:text-dark-text-secondary">
              <span className="text-center sm:text-left">
                Click "Add Friend" to quickly add players to your friend list
              </span>
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text-primary transition-colors rounded-md hover:bg-gray-100 dark:hover:bg-dark-surface-hover self-center sm:self-auto"
              >
                Close
              </button>
            </div>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
