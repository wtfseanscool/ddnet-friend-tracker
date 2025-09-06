/**
 * Version management utility for cache busting and update detection
 */

const APP_VERSION = '0.1.1'; // Update this when making breaking changes
const VERSION_KEY = 'ddnet-friend-tracker-version';

export class VersionManager {
  /**
   * Check if the app version has changed and clear cache if needed
   */
  static checkAndUpdateVersion(): boolean {
    const storedVersion = localStorage.getItem(VERSION_KEY);

    if (storedVersion !== APP_VERSION) {
      console.log(
        `Version changed from ${storedVersion} to ${APP_VERSION}, clearing cache...`
      );

      // Clear relevant cache items
      this.clearAppCache();

      // Update stored version
      localStorage.setItem(VERSION_KEY, APP_VERSION);

      return true; // Version was updated
    }

    return false; // No version change
  }

  /**
   * Clear application cache items (but preserve user data)
   */
  private static clearAppCache(): void {
    const keysToPreserve = [
      'ddnet-friend-tracker-store', // User's friends and settings
      'ddnet-server-favorites', // User's favorite servers
      'ddnet-server-browser-kog-filter', // User's filter preferences
    ];

    // Get all localStorage keys
    const allKeys = Object.keys(localStorage);

    // Clear cache items but preserve user data
    allKeys.forEach((key) => {
      if (!keysToPreserve.includes(key) && key.startsWith('ddnet-')) {
        localStorage.removeItem(key);
      }
    });

    // Clear any service worker cache if available
    if ('caches' in window) {
      caches.keys().then((cacheNames) => {
        cacheNames.forEach((cacheName) => {
          if (cacheName.includes('ddnet-friend-tracker')) {
            caches.delete(cacheName);
          }
        });
      });
    }
  }

  /**
   * Get current app version
   */
  static getCurrentVersion(): string {
    return APP_VERSION;
  }

  /**
   * Get stored version
   */
  static getStoredVersion(): string | null {
    return localStorage.getItem(VERSION_KEY);
  }

  /**
   * Force clear all cache (for debugging)
   */
  static forceClearCache(): void {
    this.clearAppCache();
    localStorage.setItem(VERSION_KEY, APP_VERSION);
  }
}
