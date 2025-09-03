const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // App info
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // Notifications
  showNotification: (options) =>
    ipcRenderer.invoke('show-notification', options),

  // Tray management
  setTrayTooltip: (tooltip) => ipcRenderer.invoke('set-tray-tooltip', tooltip),
  updateTrayStatus: (status) =>
    ipcRenderer.invoke('update-tray-status', status),

  // Auto-updater
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),

  // Event listeners
  onRefreshAllFriends: (callback) => {
    ipcRenderer.on('refresh-all-friends', callback);
    return () => ipcRenderer.removeListener('refresh-all-friends', callback);
  },

  onOpenSettings: (callback) => {
    ipcRenderer.on('open-settings', callback);
    return () => ipcRenderer.removeListener('open-settings', callback);
  },

  onProtocolUrl: (callback) => {
    ipcRenderer.on('handle-protocol-url', callback);
    return () => ipcRenderer.removeListener('handle-protocol-url', callback);
  },

  // Platform detection
  platform: process.platform,
  isElectron: true,
});
