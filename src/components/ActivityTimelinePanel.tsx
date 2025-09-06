import React, { useState } from 'react';
import { useAppStore } from '../store';
import { formatDistanceToNow } from 'date-fns';
import {
  UserIcon,
  ServerIcon,
  ClockIcon,
  ArrowRightIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { ActivityEvent } from '../types';

export const ActivityTimelinePanel: React.FC = () => {
  const { activityEvents, removeActivityEvent } = useAppStore();
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);

  const ActivityItem: React.FC<{ event: ActivityEvent }> = ({ event }) => {
    const getEventIcon = () => {
      switch (event.type) {
        case 'online':
          return <div className="w-3 h-3 bg-ddnet-secondary rounded-full" />;
        case 'offline':
          return <div className="w-3 h-3 bg-ddnet-gray-400 rounded-full" />;
        case 'server_change':
          return <ServerIcon className="w-4 h-4 text-ddnet-accent" />;
        default:
          return <UserIcon className="w-4 h-4 text-ddnet-gray-400" />;
      }
    };

    const getEventText = () => {
      switch (event.type) {
        case 'online':
          return (
            <div>
              <span className="font-medium text-ddnet-gray-900 dark:text-white">
                {event.friendName}
              </span>
              <span className="text-ddnet-gray-600 dark:text-dark-text-secondary">
                {' '}
                came online
              </span>
              {event.serverName && (
                <div className="text-sm text-ddnet-gray-500 dark:text-dark-text-tertiary">
                  Playing on {event.serverName}
                </div>
              )}
            </div>
          );
        case 'offline':
          return (
            <div>
              <span className="font-medium text-ddnet-gray-900 dark:text-white">
                {event.friendName}
              </span>
              <span className="text-ddnet-gray-600 dark:text-dark-text-secondary">
                {' '}
                went offline
              </span>
            </div>
          );
        case 'server_change':
          return (
            <div>
              <span className="font-medium text-ddnet-gray-900 dark:text-white">
                {event.friendName}
              </span>
              <span className="text-ddnet-gray-600 dark:text-dark-text-secondary">
                {' '}
                changed servers
              </span>
              {event.previousServerName && event.serverName && (
                <div className="text-sm text-ddnet-gray-500 dark:text-dark-text-tertiary flex items-center">
                  {event.previousServerName}
                  <ArrowRightIcon className="w-3 h-3 mx-1" />
                  {event.serverName}
                </div>
              )}
            </div>
          );
        default:
          return event.friendName;
      }
    };

    return (
      <div
        className="relative flex items-start space-x-3 p-3 hover:bg-ddnet-gray-50 dark:hover:bg-dark-surface-hover rounded-lg transition-colors group cursor-pointer"
        onMouseEnter={() => setHoveredEventId(event.id)}
        onMouseLeave={() => setHoveredEventId(null)}
      >
        <div className="flex-shrink-0 mt-1">{getEventIcon()}</div>
        <div className="flex-1 min-w-0 pr-8">
          {getEventText()}
          <div className="text-xs text-ddnet-gray-500 dark:text-dark-text-tertiary mt-1">
            {(() => {
              try {
                // Ensure timestamp is a valid Date object
                const timestamp =
                  event.timestamp instanceof Date
                    ? event.timestamp
                    : new Date(event.timestamp);

                // Check if the date is valid
                if (isNaN(timestamp.getTime())) {
                  return 'Invalid date';
                }

                return formatDistanceToNow(timestamp, { addSuffix: true });
              } catch (error) {
                console.warn(
                  'Error formatting activity timestamp:',
                  error,
                  event
                );
                return 'Unknown time';
              }
            })()}
          </div>
        </div>
        {hoveredEventId === event.id && (
          <button
            onClick={() => removeActivityEvent(event.id)}
            className="absolute top-3 right-3 p-1 text-ddnet-gray-400 hover:text-ddnet-danger dark:text-dark-text-tertiary dark:hover:text-ddnet-danger transition-colors rounded"
            title="Remove this activity"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Content */}
      <div
        className="flex-1 overflow-y-auto scrollbar-thin min-h-0"
        style={{ minHeight: '200px' }}
      >
        {activityEvents.length > 0 ? (
          <div className="space-y-1">
            {activityEvents.map((event) => (
              <ActivityItem key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center">
              <ClockIcon className="w-12 h-12 text-ddnet-gray-300 dark:text-ddnet-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-ddnet-gray-900 dark:text-white mb-2">
                No Recent Activity
              </h3>
              <p className="text-ddnet-gray-500 dark:text-dark-text-secondary">
                Friend activity will appear here as they come online, go
                offline, or change servers based on your notification settings.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
