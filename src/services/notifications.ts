import { Friend, NotificationSettings } from '../types';
import logger from '../utils/logger';

export class NotificationService {
  private static instance: NotificationService;
  private permission: NotificationPermission = 'default';

  // Batching system for native notifications
  private batchTimeout: NodeJS.Timeout | null = null;
  private pendingNotifications: {
    online: Friend[];
    offline: Friend[];
    serverChange: Array<{
      friend: Friend;
      oldServer: string;
      newServer: string;
    }>;
  } = {
    online: [],
    offline: [],
    serverChange: [],
  };

  private constructor() {
    this.checkPermission();
  }

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  private checkPermission() {
    if ('Notification' in window) {
      this.permission = Notification.permission;
    }
  }

  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      logger.warn('This browser does not support notifications');
      return false;
    }

    if (this.permission === 'granted') {
      return true;
    }

    if (this.permission === 'denied') {
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      this.permission = permission;
      return permission === 'granted';
    } catch (error) {
      logger.error('Error requesting notification permission:', error);
      return false;
    }
  }

  private canShowNotification(settings: NotificationSettings): boolean {
    return (
      settings.useNativeNotifications &&
      this.permission === 'granted' &&
      'Notification' in window
    );
  }

  private processBatchedNotifications(): void {
    const { online, offline, serverChange } = this.pendingNotifications;

    // Process online notifications
    if (online.length > 0) {
      if (online.length === 1) {
        const friend = online[0];
        const title = 'Friend Online';
        const body = friend.server
          ? `${friend.username} is now playing on ${friend.server.name}`
          : `${friend.username} is now online`;
        this.showNotification(title, body, '/favicon.ico', [], 'friend-online');
      } else {
        const title = `${online.length} Friends Online`;
        const names = online
          .slice(0, 3)
          .map((f) => f.username)
          .join(', ');
        const body =
          online.length > 3
            ? `${names} and ${online.length - 3} more came online`
            : `${names} came online`;
        this.showNotification(title, body, '/favicon.ico', [], 'friend-online');
      }
    }

    // Process offline notifications
    if (offline.length > 0) {
      if (offline.length === 1) {
        const friend = offline[0];
        const title = 'Friend Offline';
        const body = `${friend.username} went offline`;
        this.showNotification(
          title,
          body,
          '/favicon.ico',
          [],
          'friend-offline'
        );
      } else {
        const title = `${offline.length} Friends Offline`;
        const names = offline
          .slice(0, 3)
          .map((f) => f.username)
          .join(', ');
        const body =
          offline.length > 3
            ? `${names} and ${offline.length - 3} more went offline`
            : `${names} went offline`;
        this.showNotification(
          title,
          body,
          '/favicon.ico',
          [],
          'friend-offline'
        );
      }
    }

    // Process server change notifications
    if (serverChange.length > 0) {
      if (serverChange.length === 1) {
        const { friend, oldServer, newServer } = serverChange[0];
        const title = 'Server Change';
        const body = `${friend.username} moved from ${oldServer} to ${newServer}`;
        this.showNotification(title, body, '/favicon.ico', [], 'server-change');
      } else {
        const title = `${serverChange.length} Server Changes`;
        const body = `${serverChange.length} friends changed servers`;
        this.showNotification(title, body, '/favicon.ico', [], 'server-change');
      }
    }

    // Clear pending notifications
    this.pendingNotifications = { online: [], offline: [], serverChange: [] };
    this.batchTimeout = null;
  }

  private scheduleBatchProcessing(): void {
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
    }

    this.batchTimeout = setTimeout(() => {
      this.processBatchedNotifications();
    }, 2000); // 2 second batching window
  }

  showNotification(
    title: string,
    body: string,
    icon?: string,
    _actions?: any[],
    tag?: string
  ): Notification | null {
    if (this.permission !== 'granted') {
      return null;
    }

    try {
      const notification = new Notification(title, {
        body,
        icon: icon || '/favicon.ico',
        // badge: '/favicon.ico',
        tag: tag || 'ddnet-friend-tracker',
        requireInteraction: false,
        // actions, // Not supported in all browsers
      });

      // Auto-close after 5 seconds
      setTimeout(() => {
        notification.close();
      }, 5000);

      return notification;
    } catch (error) {
      logger.error('Error showing notification:', error);
      return null;
    }
  }

  showFriendOnlineNotification(friend: Friend): void {
    // Check if this type of notification is enabled
    if (!friend.notificationSettings.onOnline) {
      return;
    }

    const title = 'Friend Online';
    const body = friend.server
      ? `${friend.username} is now playing on ${friend.server.name}`
      : `${friend.username} is now online`;

    // Add to batch for native notifications if enabled
    if (this.canShowNotification(friend.notificationSettings)) {
      this.pendingNotifications.online.push(friend);
      this.scheduleBatchProcessing();
    }

    // Always show in-app notification immediately for better visibility
    this.showInAppNotification(title, body, 'info');
  }

  showFriendOfflineNotification(friend: Friend): void {
    // Check if this type of notification is enabled
    if (!friend.notificationSettings.onOffline) {
      return;
    }

    const title = 'Friend Offline';
    const body = `${friend.username} went offline`;

    // Add to batch for native notifications if enabled
    if (this.canShowNotification(friend.notificationSettings)) {
      this.pendingNotifications.offline.push(friend);
      this.scheduleBatchProcessing();
    }

    // Always show in-app notification immediately for better visibility
    this.showInAppNotification(title, body, 'info');
  }

  showServerChangeNotification(
    friend: Friend,
    oldServer: string,
    newServer: string
  ): void {
    // Check if this type of notification is enabled
    if (!friend.notificationSettings.onServerChange) {
      return;
    }

    const title = 'Server Change';
    const body = `${friend.username} moved from ${oldServer} to ${newServer}`;

    // Add to batch for native notifications if enabled
    if (this.canShowNotification(friend.notificationSettings)) {
      this.pendingNotifications.serverChange.push({
        friend,
        oldServer,
        newServer,
      });
      this.scheduleBatchProcessing();
    }

    // Always show in-app notification immediately for better visibility
    this.showInAppNotification(title, body, 'info');
  }

  // In-app notification with improved stacking
  showInAppNotification(
    title: string,
    body: string,
    type: 'info' | 'success' | 'warning' | 'error' = 'info',
    duration: number = 5000
  ): void {
    // Get or create notification container
    let container = document.getElementById('notification-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'notification-container';
      container.className =
        'fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none';
      document.body.appendChild(container);
    }

    // Create notification element
    const notification = document.createElement('div');
    notification.className = `
      max-w-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 
      rounded-lg shadow-lg p-4 transform transition-all duration-300 ease-in-out
      pointer-events-auto opacity-0 translate-x-full
      ${type === 'error' ? 'border-red-500' : ''}
      ${type === 'success' ? 'border-green-500' : ''}
      ${type === 'warning' ? 'border-yellow-500' : ''}
      ${type === 'info' ? 'border-blue-500' : ''}
    `;

    notification.innerHTML = `
      <div class="flex items-start">
        <div class="flex-shrink-0">
          ${this.getNotificationIcon(type)}
        </div>
        <div class="ml-3 flex-1">
          <h4 class="text-sm font-medium text-gray-900 dark:text-white">
            ${title}
          </h4>
          <p class="text-sm text-gray-600 dark:text-gray-300 mt-1">
            ${body}
          </p>
        </div>
        <button class="ml-3 flex-shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
      </div>
    `;

    // Add close functionality
    const closeButton = notification.querySelector('button');
    if (closeButton) {
      closeButton.addEventListener('click', () => {
        this.removeNotification(notification);
      });
    }

    // Insert at the top of the container (newest first)
    container.insertBefore(notification, container.firstChild);

    // Limit to maximum 5 notifications
    const notifications = container.children;
    if (notifications.length > 5) {
      // Remove oldest notifications (from the bottom)
      for (let i = notifications.length - 1; i >= 5; i--) {
        this.removeNotification(notifications[i] as HTMLElement);
      }
    }

    // Animate in
    requestAnimationFrame(() => {
      notification.style.opacity = '1';
      notification.style.transform = 'translateX(0)';
    });

    // Auto-remove after duration
    setTimeout(() => {
      this.removeNotification(notification);
    }, duration);
  }

  private removeNotification(notification: HTMLElement): void {
    if (!notification.parentNode) return;

    // Animate out
    notification.style.opacity = '0';
    notification.style.transform = 'translateX(100%)';
    notification.style.maxHeight = notification.offsetHeight + 'px';

    // Remove after animation
    setTimeout(() => {
      notification.style.maxHeight = '0';
      notification.style.marginBottom = '0';
      notification.style.paddingTop = '0';
      notification.style.paddingBottom = '0';

      setTimeout(() => {
        if (notification.parentNode) {
          notification.remove();

          // Clean up container if empty
          const container = document.getElementById('notification-container');
          if (container && container.children.length === 0) {
            container.remove();
          }
        }
      }, 150);
    }, 300);
  }

  private getNotificationIcon(type: string): string {
    const iconClass = 'w-5 h-5';

    switch (type) {
      case 'success':
        return `<svg class="${iconClass} text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
        </svg>`;
      case 'error':
        return `<svg class="${iconClass} text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
        </svg>`;
      case 'warning':
        return `<svg class="${iconClass} text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
        </svg>`;
      default:
        return `<svg class="${iconClass} text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>`;
    }
  }

  // Check if notifications are supported
  isSupported(): boolean {
    return 'Notification' in window;
  }

  // Get current permission status
  getPermission(): NotificationPermission {
    return this.permission;
  }

  // Force process any pending batched notifications
  flushBatchedNotifications(): void {
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
      this.processBatchedNotifications();
    }
  }

  // Test notification with settings
  async testNotification(settings?: NotificationSettings): Promise<void> {
    const hasPermission = await this.requestPermission();

    // If settings provided, follow the same logic as real notifications
    if (settings) {
      // Show native notification if enabled and permission granted
      if (this.canShowNotification(settings)) {
        this.showNotification(
          'Test Notification',
          'DDNet Friend Tracker notifications are working!',
          '/favicon.ico'
        );
      }

      // Always show in-app notification (same as real notifications)
      this.showInAppNotification(
        'Test Notification',
        'DDNet Friend Tracker notifications are working!',
        'info'
      );
    } else {
      // Legacy behavior for backward compatibility
      if (hasPermission) {
        this.showNotification(
          'Test Notification',
          'DDNet Friend Tracker notifications are working!',
          '/favicon.ico'
        );
      } else {
        this.showInAppNotification(
          'Notification Test',
          'Browser notifications are not available. Using in-app notifications instead.',
          'warning'
        );
      }
    }
  }
}

// Export singleton instance
export default NotificationService.getInstance();
