import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store';
import { formatDistanceToNow } from 'date-fns';

interface StatusBarProps {
  lastRefresh?: Date;
  isRefreshing: boolean;
  errors: string[];
  onClearErrors: () => void;
}

const StatusBar: React.FC<StatusBarProps> = ({
  lastRefresh,
  isRefreshing,
  errors,
  onClearErrors,
}) => {
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const [, setCurrentTime] = useState(new Date());
  const { friends } = useAppStore();

  // Update current time every minute to refresh the "Updated X minutes ago" display
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  const totalFriends = friends.length;
  const onlineFriends = friends.filter((f) => f.status === 'online').length;
  const offlineFriends = friends.filter((f) => f.status === 'offline').length;
  const unknownFriends = friends.filter((f) => f.status === 'unknown').length;

  const getConnectionStatus = () => {
    if (isRefreshing) {
      return { text: 'Refreshing...', color: 'text-ddnet-accent' };
    }

    if (errors.length > 0) {
      return { text: 'Connection issues', color: 'text-ddnet-danger' };
    }

    if (lastRefresh) {
      const timeSinceRefresh = Date.now() - lastRefresh.getTime();
      if (timeSinceRefresh > 5 * 60 * 1000) {
        // 5 minutes
        return { text: 'Stale data', color: 'text-ddnet-accent' };
      }
    }

    return { text: 'Connected', color: 'text-ddnet-secondary' };
  };

  const connectionStatus = getConnectionStatus();

  return (
    <>
      <div className="bg-white dark:bg-dark-surface-primary border-t border-ddnet-gray-200 dark:border-dark-border-primary px-4 py-2 shadow-sm">
        <div className="flex items-center justify-between text-sm">
          {/* Left Side - Friend Statistics */}
          <div className="flex items-center space-x-6">
            {/* Total Friends */}
            <div className="flex items-center space-x-2">
              <svg
                className="w-4 h-4 text-ddnet-gray-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              <span className="text-ddnet-gray-700 dark:text-dark-text-secondary">
                {totalFriends} friend{totalFriends !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Online/Offline Status */}
            {totalFriends > 0 && (
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-ddnet-secondary rounded-full"></div>
                  <span className="text-ddnet-gray-700 dark:text-dark-text-secondary">
                    {onlineFriends} online
                  </span>
                </div>

                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-ddnet-gray-400 rounded-full"></div>
                  <span className="text-ddnet-gray-700 dark:text-dark-text-secondary">
                    {offlineFriends} offline
                  </span>
                </div>

                {unknownFriends > 0 && (
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-ddnet-accent rounded-full"></div>
                    <span className="text-ddnet-gray-700 dark:text-dark-text-secondary">
                      {unknownFriends} unknown
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side - Connection Status and Last Refresh */}
          <div className="flex items-center space-x-6">
            {/* Last Refresh Time */}
            {lastRefresh && (
              <div className="flex items-center space-x-2">
                <svg
                  className="w-4 h-4 text-ddnet-gray-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span className="text-ddnet-gray-600 dark:text-dark-text-tertiary">
                  Updated{' '}
                  {formatDistanceToNow(lastRefresh, { addSuffix: true })}
                </span>
              </div>
            )}

            {/* Connection Status */}
            <div className="flex items-center space-x-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  connectionStatus.color === 'text-ddnet-secondary'
                    ? 'bg-ddnet-secondary'
                    : connectionStatus.color === 'text-ddnet-accent'
                      ? 'bg-ddnet-accent'
                      : 'bg-ddnet-danger'
                }`}
              ></div>
              <span className={connectionStatus.color}>
                {connectionStatus.text}
              </span>
            </div>

            {/* Error Indicator */}
            {errors.length > 0 && (
              <button
                onClick={() => setShowErrorDetails(!showErrorDetails)}
                className="flex items-center space-x-2 text-ddnet-danger hover:text-red-600 transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                  />
                </svg>
                <span>
                  {errors.length} error{errors.length !== 1 ? 's' : ''}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error Details Panel */}
      {showErrorDetails && errors.length > 0 && (
        <div className="bg-ddnet-danger/10 dark:bg-ddnet-danger/20 border-t border-ddnet-danger/20 dark:border-ddnet-danger/30 px-4 py-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h4 className="text-sm font-medium text-ddnet-danger mb-2">
                Recent Errors ({errors.length})
              </h4>
              <div className="space-y-1 max-h-32 overflow-y-auto scrollbar-thin">
                {errors.map((error, index) => (
                  <div
                    key={index}
                    className="text-xs text-ddnet-gray-700 dark:text-dark-text-secondary bg-white dark:bg-dark-surface-secondary rounded px-2 py-1 border border-ddnet-gray-200 dark:border-dark-border-primary"
                  >
                    {error}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center space-x-2 ml-4">
              <button
                onClick={onClearErrors}
                className="text-xs bg-ddnet-danger text-white px-2 py-1 rounded hover:bg-red-600 transition-colors"
              >
                Clear
              </button>
              <button
                onClick={() => setShowErrorDetails(false)}
                className="text-ddnet-gray-500 hover:text-ddnet-gray-700 dark:text-dark-text-tertiary dark:hover:text-dark-text-secondary"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default StatusBar;
