import { Friend, Folder, NotificationSettings } from '../types';

// Data structure for export/import
export interface ExportData {
  version: string;
  timestamp: string;
  friends: Friend[];
  folders: Folder[];
  settings: {
    defaultNotificationSettings: NotificationSettings;
    autoRefreshInterval: number;
    autoRefreshEnabled: boolean;
    compactMode: boolean;
    exitBehavior: 'ask' | 'quit' | 'tray';
    theme: 'light' | 'dark' | 'system';
  };
}

// Simple encryption using Web Crypto API
class CryptoService {
  private static readonly ALGORITHM = 'AES-GCM';
  private static readonly KEY_LENGTH = 256;
  private static readonly IV_LENGTH = 12;

  // Generate a key from a password using PBKDF2
  private static async deriveKey(
    password: string,
    salt: Uint8Array
  ): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt as BufferSource,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: this.ALGORITHM, length: this.KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );
  }

  // Encrypt data with a password
  static async encrypt(data: string, password: string): Promise<string> {
    const encoder = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));

    const key = await this.deriveKey(password, salt);
    const encrypted = await crypto.subtle.encrypt(
      { name: this.ALGORITHM, iv },
      key,
      encoder.encode(data)
    );

    // Combine salt + iv + encrypted data
    const combined = new Uint8Array(
      salt.length + iv.length + encrypted.byteLength
    );
    combined.set(salt, 0);
    combined.set(iv, salt.length);
    combined.set(new Uint8Array(encrypted), salt.length + iv.length);

    return btoa(String.fromCharCode(...combined));
  }

  // Decrypt data with a password
  static async decrypt(
    encryptedData: string,
    password: string
  ): Promise<string> {
    try {
      const combined = new Uint8Array(
        atob(encryptedData)
          .split('')
          .map((char) => char.charCodeAt(0))
      );

      const salt = combined.slice(0, 16);
      const iv = combined.slice(16, 16 + this.IV_LENGTH);
      const encrypted = combined.slice(16 + this.IV_LENGTH);

      const key = await this.deriveKey(password, salt);
      const decrypted = await crypto.subtle.decrypt(
        { name: this.ALGORITHM, iv },
        key,
        encrypted
      );

      return new TextDecoder().decode(decrypted);
    } catch (error) {
      throw new Error(
        'Failed to decrypt data. Invalid password or corrupted data.'
      );
    }
  }
}

export class ImportExportService {
  private static readonly CURRENT_VERSION = '1.0.0';
  private static readonly DEFAULT_PASSWORD = 'ddnet-friend-tracker-2024';

  // Create export data from store state
  static createExportData(
    friends: Friend[],
    folders: Folder[],
    settings: ExportData['settings']
  ): ExportData {
    return {
      version: this.CURRENT_VERSION,
      timestamp: new Date().toISOString(),
      friends: friends.map((friend) => ({
        ...friend,
        // Remove runtime data that shouldn't be exported
        status: 'unknown' as const,
        server: undefined,
        lastSeen: undefined,
      })),
      folders,
      settings,
    };
  }

  // Export to JSON file
  static async exportToFile(data: ExportData): Promise<void> {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ddnet-friends-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Import from JSON file
  static async importFromFile(): Promise<ExportData> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';

      input.onchange = async (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) {
          reject(new Error('No file selected'));
          return;
        }

        try {
          const text = await file.text();
          const data = JSON.parse(text) as ExportData;

          // Validate the data structure
          if (!data.version || !data.friends || !data.folders) {
            throw new Error('Invalid file format');
          }

          resolve(data);
        } catch (error) {
          reject(
            new Error('Failed to parse file: ' + (error as Error).message)
          );
        }
      };

      // Handle cancellation when user closes dialog without selecting
      input.oncancel = () => {
        reject(new Error('No file selected'));
      };

      input.click();
    });
  }

  // Create share code (encrypted base64)
  static async createShareCode(data: ExportData): Promise<string> {
    const jsonString = JSON.stringify(data);
    return await CryptoService.encrypt(jsonString, this.DEFAULT_PASSWORD);
  }

  // Parse share code
  static async parseShareCode(shareCode: string): Promise<ExportData> {
    try {
      const decrypted = await CryptoService.decrypt(
        shareCode,
        this.DEFAULT_PASSWORD
      );
      const data = JSON.parse(decrypted) as ExportData;

      // Validate the data structure
      if (!data.version || !data.friends || !data.folders) {
        throw new Error('Invalid share code format');
      }

      return data;
    } catch (error) {
      throw new Error('Invalid share code: ' + (error as Error).message);
    }
  }

  // Copy share code to clipboard
  static async copyShareCodeToClipboard(shareCode: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(shareCode);
    } catch (error) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = shareCode;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
  }

  // Validate import data before applying
  static validateImportData(data: ExportData): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check version compatibility
    if (!data.version) {
      errors.push('Missing version information');
    }

    // Validate friends
    if (!Array.isArray(data.friends)) {
      errors.push('Invalid friends data');
    } else {
      data.friends.forEach((friend, index) => {
        if (!friend.id || !friend.username) {
          errors.push(`Friend ${index + 1}: Missing required fields`);
        }
        if (friend.username && friend.username.length > 15) {
          errors.push(`Friend ${index + 1}: Username too long`);
        }
      });
    }

    // Validate folders
    if (!Array.isArray(data.folders)) {
      errors.push('Invalid folders data');
    } else {
      data.folders.forEach((folder, index) => {
        if (!folder.id || !folder.name) {
          errors.push(`Folder ${index + 1}: Missing required fields`);
        }
        if (folder.name && folder.name.length > 50) {
          errors.push(`Folder ${index + 1}: Name too long`);
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}
