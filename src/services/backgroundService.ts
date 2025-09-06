import { useAppStore } from '../store';
import { Friend } from '../types';
import logger from '../utils/logger';
import notificationService from './notifications';

export class BackgroundService {
  private static instance: BackgroundService;
  private isTabVisible = true;
  private backgroundSyncInterval: number | null = null;
  private lastActiveTime = Date.now();
  private serviceWorkerRegistration: ServiceWorkerRegistration | null = null;
  private isElectron = false;
  private isEnabled = false;

  private constructor() {
    this.checkEnvironment();
    if (this.isEnabled) {
      this.initializePageVisibility();
      this.initializeServiceWorker();
    } else {
      logger.log(
        'BackgroundService: Disabled - running in Electron or service workers not supported'
      );
    }
  }

  private checkEnvironment(): void {
    // Check if running in Electron
    this.isElectron =
      !!(window as any).electronAPI ||
      navigator.userAgent.toLowerCase().includes('electron') ||
      !!(window as any).require;

    // Check if in development mode using multiple indicators
    // For Electron: Only consider it development if it's loading from the dev server
    // For Web: Check various development indicators
    let isDevelopment = false;

    if (this.isElectron) {
      // In Electron, only consider it development if loading from dev server
      isDevelopment =
        window.location.protocol === 'http:' &&
        window.location.hostname === 'localhost' &&
        window.location.port === '5173';
    } else {
      // In web browsers, use broader development detection
      const isLocalhost =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      const isDevPort = window.location.port === '5173'; // Vite dev server port
      const isViteDev = import.meta.env.DEV;

      isDevelopment = isLocalhost && (isDevPort || isViteDev);
    }

    // Only enable background service in production PWA web mode (not Electron or dev)
    this.isEnabled =
      !this.isElectron && !isDevelopment && 'serviceWorker' in navigator;

    logger.log(
      `BackgroundService: Environment check - Electron: ${this.isElectron}, Development: ${isDevelopment} (protocol: ${window.location.protocol}, hostname: ${window.location.hostname}, port: ${window.location.port}), Enabled: ${this.isEnabled}`
    );
  }

  static getInstance(): BackgroundService {
    if (!BackgroundService.instance) {
      BackgroundService.instance = new BackgroundService();
    }
    return BackgroundService.instance;
  }

  private initializePageVisibility(): void {
    if (!this.isEnabled) return;

    // Page Visibility API
    document.addEventListener('visibilitychange', () => {
      const wasVisible = this.isTabVisible;
      this.isTabVisible = !document.hidden;

      logger.log(
        `BackgroundService: Tab visibility changed - ${this.isTabVisible ? 'visible' : 'hidden'}`
      );

      if (this.isTabVisible && !wasVisible) {
        // Tab became visible - resume normal operation
        this.onTabVisible();
      } else if (!this.isTabVisible && wasVisible) {
        // Tab became hidden - start background operation
        this.onTabHidden();
      }
    });

    // Window focus/blur events as fallback
    window.addEventListener('focus', () => {
      if (!this.isTabVisible) {
        this.isTabVisible = true;
        this.onTabVisible();
      }
    });

    window.addEventListener('blur', () => {
      if (this.isTabVisible) {
        this.isTabVisible = false;
        this.onTabHidden();
      }
    });

    // Before unload - clean up
    window.addEventListener('beforeunload', () => {
      this.cleanup();
    });
  }

  private async initializeServiceWorker(): Promise<void> {
    if (!this.isEnabled) return;

    if ('serviceWorker' in navigator) {
      try {
        this.serviceWorkerRegistration = await navigator.serviceWorker.ready;
        logger.log('BackgroundService: Service Worker ready');

        // Listen for messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
          this.handleServiceWorkerMessage(event.data);
        });
      } catch (error) {
        logger.error(
          'BackgroundService: Service Worker initialization failed:',
          error
        );
      }
    }
  }

  private onTabVisible(): void {
    if (!this.isEnabled) return;

    logger.log('BackgroundService: Tab became visible');

    // Clear background sync interval
    if (this.backgroundSyncInterval) {
      clearInterval(this.backgroundSyncInterval);
      this.backgroundSyncInterval = null;
    }

    // Check if we need to refresh data after being in background
    const timeSinceLastActive = Date.now() - this.lastActiveTime;
    const { autoRefreshInterval, autoRefreshEnabled } = useAppStore.getState();

    if (
      autoRefreshEnabled &&
      timeSinceLastActive > autoRefreshInterval * 60 * 1000
    ) {
      logger.log(
        'BackgroundService: Triggering refresh after background period'
      );
      this.triggerDataRefresh();
    }

    this.lastActiveTime = Date.now();
  }

  private onTabHidden(): void {
    if (!this.isEnabled) return;

    logger.log('BackgroundService: Tab became hidden');
    this.lastActiveTime = Date.now();

    const { autoRefreshEnabled, autoRefreshInterval } = useAppStore.getState();

    if (autoRefreshEnabled) {
      // Start background sync
      this.startBackgroundSync(autoRefreshInterval);

      // Register background sync with service worker
      this.registerBackgroundSync();
    }
  }

  private startBackgroundSync(intervalMinutes: number): void {
    if (!this.isEnabled) return;

    // Use the user-defined refresh interval (no battery-friendly adjustment)
    const backgroundInterval = intervalMinutes;

    logger.log(
      `BackgroundService: Starting background sync every ${backgroundInterval} minutes`
    );

    this.backgroundSyncInterval = window.setInterval(
      () => {
        logger.log('BackgroundService: Background sync tick');
        this.performBackgroundSync();
      },
      backgroundInterval * 60 * 1000
    );
  }

  private async registerBackgroundSync(): Promise<void> {
    if (
      !this.isEnabled ||
      !this.serviceWorkerRegistration ||
      !('sync' in this.serviceWorkerRegistration)
    ) {
      logger.warn('BackgroundService: Background Sync not supported');
      return;
    }

    try {
      // Check if sync is supported
      if ('sync' in this.serviceWorkerRegistration) {
        await (this.serviceWorkerRegistration as any).sync.register(
          'friend-status-sync'
        );
        logger.log('BackgroundService: Background sync registered');
      } else {
        logger.warn(
          'BackgroundService: Background Sync API not supported in this browser'
        );
      }
    } catch (error) {
      logger.error(
        'BackgroundService: Failed to register background sync:',
        error
      );
    }
  }

  private async performBackgroundSync(): Promise<void> {
    if (!this.isEnabled) return;

    try {
      // Store current friends data for service worker
      const { friends } = useAppStore.getState();
      await this.storeFriendsForServiceWorker(friends);

      // Trigger service worker sync
      if (
        this.serviceWorkerRegistration &&
        'sync' in this.serviceWorkerRegistration
      ) {
        await (this.serviceWorkerRegistration as any).sync.register(
          'friend-status-sync'
        );
      }

      // Also perform direct sync if possible (for immediate feedback)
      this.triggerDataRefresh();
    } catch (error) {
      logger.error('BackgroundService: Background sync failed:', error);
    }
  }

  private async storeFriendsForServiceWorker(friends: any[]): Promise<void> {
    if (!this.isEnabled) return;

    try {
      // Store in IndexedDB for service worker access
      const dbName = 'ddnet-friend-tracker';
      const storeName = 'friends';

      const request = indexedDB.open(dbName, 1);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);

        // Clear existing data
        store.clear();

        // Store current friends
        friends.forEach((friend) => {
          store.add({
            id: friend.id,
            username: friend.username,
            status: friend.status,
            server: friend.server,
            notificationSettings: friend.notificationSettings,
            lastUpdated: Date.now(),
          });
        });

        transaction.oncomplete = () => {
          logger.log(
            'BackgroundService: Friends data stored for service worker'
          );
        };
      };
    } catch (error) {
      logger.error('BackgroundService: Failed to store friends data:', error);
    }
  }

  private triggerDataRefresh(): void {
    if (!this.isEnabled) return;

    // Trigger a refresh of all data
    // This will work with existing TanStack Query setup
    window.dispatchEvent(new CustomEvent('background-refresh-trigger'));
  }

  private handleServiceWorkerMessage(data: any): void {
    if (!this.isEnabled) return;

    logger.log('BackgroundService: Message from service worker:', data);

    switch (data.type) {
      case 'FRIEND_STATUS_UPDATED':
        this.handleFriendStatusUpdate(data.data);
        break;
      case 'BACKGROUND_SYNC_COMPLETE':
        logger.log('BackgroundService: Background sync completed');
        break;
      default:
        logger.log('BackgroundService: Unknown message type:', data.type);
    }
  }

  private handleFriendStatusUpdate(updates: any[]): void {
    if (!this.isEnabled) return;

    // Process friend status updates from service worker
    const { friends, updateFriendStatus, addActivityEvent } =
      useAppStore.getState();

    updates.forEach((update) => {
      if (update) {
        const friend = friends.find((f) => f.username === update.username);
        if (friend) {
          const oldStatus = friend.status;
          const oldServer = friend.server?.name;

          // Update friend status
          const friendUpdate: Partial<Friend> = {
            status: update.status,
            server: update.server
              ? {
                  name: update.server.name,
                  playerCount:
                    update.server.players || update.server.playerCount || 0,
                  maxPlayers: update.server.maxPlayers || 0,
                  gameType: update.server.gameType || 'Unknown',
                  mapName:
                    update.server.map || update.server.mapName || 'Unknown Map', // Use actual map name
                  isKOG:
                    update.server.name?.toLowerCase().includes('kog') || false,
                }
              : undefined,
          };

          // Set lastSeen when friend goes offline
          if (update.status === 'offline' && oldStatus === 'online') {
            friendUpdate.lastSeen = new Date();
          }

          updateFriendStatus(friend.id, friendUpdate);

          // Log activity events based on notification settings
          const notificationSettings = friend.notificationSettings;
          const friendName = friend.nickname || friend.username;

          // Log status changes
          if (oldStatus !== update.status) {
            if (
              update.status === 'online' &&
              oldStatus === 'offline' &&
              notificationSettings.onOnline
            ) {
              addActivityEvent({
                type: 'online',
                friendId: friend.id,
                friendName,
                timestamp: new Date(),
                serverName: update.server?.name,
              });
            } else if (
              update.status === 'offline' &&
              oldStatus === 'online' &&
              notificationSettings.onOffline
            ) {
              addActivityEvent({
                type: 'offline',
                friendId: friend.id,
                friendName,
                timestamp: new Date(),
              });
            }
          }

          // Log server changes
          if (
            update.server?.name &&
            oldServer &&
            update.server.name !== oldServer &&
            notificationSettings.onServerChange
          ) {
            addActivityEvent({
              type: 'server_change',
              friendId: friend.id,
              friendName,
              timestamp: new Date(),
              serverName: update.server.name,
              previousServerName: oldServer,
            });
          }

          // Show notifications for status changes
          if (oldStatus !== update.status) {
            if (update.status === 'online' && oldStatus === 'offline') {
              notificationService.showFriendOnlineNotification({
                ...friend,
                status: update.status,
                server: update.server,
              });
            } else if (update.status === 'offline' && oldStatus === 'online') {
              notificationService.showFriendOfflineNotification({
                ...friend,
                status: update.status,
              });
            }
          }

          // Show server change notifications
          if (
            update.server?.name &&
            oldServer &&
            update.server.name !== oldServer
          ) {
            notificationService.showServerChangeNotification(
              { ...friend, status: update.status, server: update.server },
              oldServer,
              update.server.name
            );
          }
        }
      }
    });
  }

  private cleanup(): void {
    if (this.backgroundSyncInterval) {
      clearInterval(this.backgroundSyncInterval);
      this.backgroundSyncInterval = null;
    }
  }

  // Public methods
  public isVisible(): boolean {
    return this.isTabVisible;
  }

  public forceBackgroundSync(): void {
    if (!this.isEnabled) return;
    this.performBackgroundSync();
  }

  public getLastActiveTime(): number {
    return this.lastActiveTime;
  }

  public isBackgroundServiceEnabled(): boolean {
    return this.isEnabled;
  }
}

// Export singleton instance
export default BackgroundService.getInstance();
