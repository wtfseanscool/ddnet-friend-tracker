import React from 'react';
import {
  UsersIcon,
  ServerIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';
import { useAppStore } from '../store';
import { useServerData } from '../hooks/useServerData';

interface QuickStatsPanelProps {
  isRefreshing: boolean;
  onToggleServerBrowser: () => void;
  onToggleActivityTimeline: () => void;
  showServerBrowser: boolean;
  showActivityTimeline: boolean;
}

export const QuickStatsPanel: React.FC<QuickStatsPanelProps> = ({
  isRefreshing,
  onToggleServerBrowser,
  onToggleActivityTimeline,
  showServerBrowser,
  showActivityTimeline,
}) => {
  const { friends } = useAppStore();
  const { servers } = useServerData();

  // Calculate friend statistics
  const totalFriends = friends.length;
  const onlineFriends = friends.filter((f) => f.status === 'online').length;
  const offlineFriends = friends.filter((f) => f.status === 'offline').length;

  // Calculate server statistics
  const totalServers = servers.length;
  const kogServers = servers.filter((s) => s.isKOG).length;
  const totalPlayers = servers.reduce(
    (sum, server) => sum + server.playerCount,
    0
  );

  const StatCard: React.FC<{
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    color?: string;
  }> = ({ title, value, subtitle, icon, color = 'text-ddnet-primary' }) => (
    <div className="bg-white dark:bg-dark-surface-secondary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg p-4">
      <div className="flex items-center">
        <div className={`${color} mr-3`}>{icon}</div>
        <div className="flex-1">
          <div className="text-2xl font-bold text-ddnet-gray-900 dark:text-white">
            {value}
          </div>
          <div className="text-sm text-ddnet-gray-600 dark:text-dark-text-secondary">
            {title}
          </div>
          {subtitle && (
            <div className="text-xs text-ddnet-gray-500 dark:text-dark-text-tertiary">
              {subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full bg-white dark:bg-dark-surface-primary border border-ddnet-gray-200 dark:border-dark-border-primary rounded-lg overflow-hidden">
      <div className="h-full flex flex-col min-h-0">
        {/* Header */}
        <div className="px-4 py-3 border-b border-ddnet-gray-200 dark:border-dark-border-primary flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ddnet-gray-900 dark:text-white">
            Dashboard Overview
          </h2>
          <div className="flex items-center space-x-2">
            {/* Panel Toggle Buttons */}
            <button
              onClick={onToggleServerBrowser}
              className={`p-2 rounded-md transition-colors ${
                showServerBrowser
                  ? 'bg-ddnet-primary text-white'
                  : 'text-ddnet-gray-500 hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover'
              }`}
              title={
                showServerBrowser
                  ? 'Hide Server Browser'
                  : 'Show Server Browser'
              }
            >
              <ServerIcon className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleActivityTimeline}
              className={`p-2 rounded-md transition-colors ${
                showActivityTimeline
                  ? 'bg-ddnet-primary text-white'
                  : 'text-ddnet-gray-500 hover:bg-ddnet-gray-100 dark:hover:bg-dark-surface-hover'
              }`}
              title={
                showActivityTimeline
                  ? 'Hide Activity Timeline'
                  : 'Show Activity Timeline'
              }
            >
              <ChartBarIcon className="w-4 h-4" />
            </button>
            {isRefreshing && (
              <div className="flex items-center text-ddnet-accent">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-ddnet-accent mr-2"></div>
                <span className="text-sm">Refreshing...</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="flex-1 p-4">
          <div className="grid grid-cols-6 gap-4 h-full">
            {/* Friend Statistics */}
            <StatCard
              title="Total Friends"
              value={totalFriends}
              icon={<UsersIcon className="w-6 h-6" />}
              color="text-ddnet-primary"
            />

            <StatCard
              title="Online Now"
              value={onlineFriends}
              subtitle={
                totalFriends > 0
                  ? `${Math.round((onlineFriends / totalFriends) * 100)}%`
                  : '0%'
              }
              icon={<div className="w-3 h-3 bg-ddnet-secondary rounded-full" />}
              color="text-ddnet-secondary"
            />

            <StatCard
              title="Offline"
              value={offlineFriends}
              icon={<div className="w-3 h-3 bg-ddnet-gray-400 rounded-full" />}
              color="text-ddnet-gray-500"
            />

            {/* Server Statistics */}
            <StatCard
              title="Total Servers"
              value={totalServers}
              icon={<ServerIcon className="w-6 h-6" />}
              color="text-ddnet-accent"
            />

            <StatCard
              title="KOG Servers"
              value={kogServers}
              subtitle={
                totalServers > 0
                  ? `${Math.round((kogServers / totalServers) * 100)}%`
                  : '0%'
              }
              icon={
                <div className="w-3 h-3 bg-dark-accent-primary rounded-full" />
              }
              color="text-dark-accent-primary"
            />

            <StatCard
              title="Total Players"
              value={totalPlayers}
              icon={<UsersIcon className="w-6 h-6" />}
              color="text-ddnet-primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
