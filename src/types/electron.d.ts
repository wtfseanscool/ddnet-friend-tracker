export interface ElectronAPI {
  // App info
  getAppVersion: () => Promise<string>;

  // Notifications
  showNotification: (options: {
    title?: string;
    body?: string;
  }) => Promise<void>;

  // Tray management
  setTrayTooltip: (tooltip: string) => Promise<void>;
  updateTrayStatus: (status: {
    onlineFriends: number;
    totalFriends: number;
  }) => Promise<void>;

  // Auto-updater
  checkForUpdates: () => Promise<{ hasUpdate: boolean; version: string }>;

  // Event listeners
  onRefreshAllFriends: (callback: () => void) => () => void;
  onOpenSettings: (callback: () => void) => () => void;
  onProtocolUrl: (callback: (url: string) => void) => () => void;

  // Platform detection
  platform: string;
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
