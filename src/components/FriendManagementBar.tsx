import React, { useState } from 'react';
import {
  MoonIcon,
  SunIcon,
  ServerIcon,
  ArrowsRightLeftIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';
import { useAppStore } from '../store';
import { useTheme } from '../contexts/ThemeContext';
import { ServerBrowser } from './ServerBrowser';
import { ImportExportModal } from './ImportExportModal';

interface FriendManagementBarProps {
  isRefreshing: boolean;
  showServerBrowser?: boolean;
  showActivityTimeline?: boolean;
  onToggleServerBrowser?: () => void;
  onToggleActivityTimeline?: () => void;
}

const FriendManagementBar: React.FC<FriendManagementBarProps> = ({
  isRefreshing: _isRefreshing,
  showServerBrowser = false,
  showActivityTimeline = false,
  onToggleServerBrowser,
  onToggleActivityTimeline,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showServerBrowserModal, setShowServerBrowserModal] = useState(false);
  const { setTheme, isDark } = useTheme();

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const {
    autoRefreshEnabled,
    autoRefreshInterval,
    setAutoRefreshEnabled,
    setAutoRefreshInterval,
    isImportExportModalOpen,
    setImportExportModalOpen,
  } = useAppStore();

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
            <h1 className="text-xl font-semibold text-ddnet-gray-900 dark:text-white">
              DDNet Friend Tracker
            </h1>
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
              onClick={() => setShowServerBrowserModal(true)}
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
            <div className="space-y-4">
              {/* Auto Refresh Section */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-6">
                  {/* Auto Refresh Toggle */}
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoRefreshEnabled}
                        onChange={(e) =>
                          setAutoRefreshEnabled(e.target.checked)
                        }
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

              {/* Separator */}
              {(onToggleServerBrowser || onToggleActivityTimeline) && (
                <div className="border-t border-ddnet-gray-200 dark:border-dark-border-primary"></div>
              )}

              {/* Panel Toggles Section */}
              {(onToggleServerBrowser || onToggleActivityTimeline) && (
                <div className="flex items-center space-x-4">
                  <span className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary font-medium">
                    Panels:
                  </span>

                  {/* Server Browser Toggle */}
                  {onToggleServerBrowser && (
                    <div className="flex items-center space-x-2">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showServerBrowser}
                          onChange={onToggleServerBrowser}
                          className="sr-only"
                        />
                        <div
                          className={`relative w-10 h-6 rounded-full transition-colors ${
                            showServerBrowser
                              ? 'bg-dark-accent-primary'
                              : 'bg-ddnet-gray-300 dark:bg-dark-surface-secondary'
                          }`}
                        >
                          <div
                            className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                              showServerBrowser ? 'translate-x-4' : ''
                            }`}
                          />
                        </div>
                      </label>
                      <div className="flex items-center space-x-1">
                        <ServerIcon className="w-4 h-4 text-ddnet-gray-600 dark:text-dark-text-tertiary" />
                        <span className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary">
                          Server Browser
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Activity Timeline Toggle */}
                  {onToggleActivityTimeline && (
                    <div className="flex items-center space-x-2">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showActivityTimeline}
                          onChange={onToggleActivityTimeline}
                          className="sr-only"
                        />
                        <div
                          className={`relative w-10 h-6 rounded-full transition-colors ${
                            showActivityTimeline
                              ? 'bg-dark-accent-primary'
                              : 'bg-ddnet-gray-300 dark:bg-dark-surface-secondary'
                          }`}
                        >
                          <div
                            className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                              showActivityTimeline ? 'translate-x-4' : ''
                            }`}
                          />
                        </div>
                      </label>
                      <div className="flex items-center space-x-1">
                        <ChartBarIcon className="w-4 h-4 text-ddnet-gray-600 dark:text-dark-text-tertiary" />
                        <span className="text-sm text-ddnet-gray-700 dark:text-dark-text-secondary">
                          Activity Timeline
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Server Browser Modal */}
      {showServerBrowserModal && (
        <ServerBrowser onClose={() => setShowServerBrowserModal(false)} />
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
