import { z } from 'zod';

// Notification Settings Schema
export const NotificationSettingsSchema = z.object({
  onOnline: z.boolean().default(true),
  onOffline: z.boolean().default(false),
  onServerChange: z.boolean().default(true),
  useNativeNotifications: z.boolean().default(true),
});

export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;

// Server Schema
export const ServerSchema = z.object({
  name: z.string(),
  playerCount: z.number().min(0),
  maxPlayers: z.number().min(1),
  gameType: z.string(),
  mapName: z.string().optional(), // Add map name field
  isKOG: z.boolean().default(false),
});

export type Server = z.infer<typeof ServerSchema>;

// Friend Schema
export const FriendSchema = z.object({
  id: z.string(),
  username: z.string().min(1).max(15),
  nickname: z.string().optional(),
  status: z.enum(['online', 'offline', 'unknown']).default('unknown'),
  server: ServerSchema.optional(),
  lastSeen: z.date().optional(),
  notificationSettings: NotificationSettingsSchema,
  folderId: z.string().optional(),
  order: z.number().default(0),
});

export type Friend = z.infer<typeof FriendSchema>;

// Folder Schema
export const FolderSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50),
  isExpanded: z.boolean().default(true),
  notificationSettings: NotificationSettingsSchema,
  overrideIndividualNotifications: z.boolean().default(false),
  order: z.number().default(0),
});

export type Folder = z.infer<typeof FolderSchema>;

// UI State Types
export interface UIState {
  selectedFriendId?: string;
  expandedFolders: Set<string>;
  isAddFriendModalOpen: boolean;
  theme: 'light' | 'dark' | 'system';
}

// Settings State Types
export interface SettingsState {
  autoRefreshInterval: number; // minutes
  autoRefreshEnabled: boolean;
  defaultNotificationSettings: NotificationSettings;
  compactMode: boolean;
  exitBehavior: 'ask' | 'quit' | 'tray'; // New setting for exit behavior
}

// DDNet Servers API Types
export interface DDNetMapInfo {
  name: string;
  sha256?: string;
  size?: number;
}

export interface DDNetServerInfo {
  max_clients: number;
  max_players: number;
  passworded: boolean;
  game_type: string;
  name: string;
  map: DDNetMapInfo | string;
  version: string;
  client_score_kind?: string;
  requires_login?: boolean;
  clients: string;
}

export interface DDNetServer {
  addresses: string[];
  location: string;
  info: DDNetServerInfo;
}

export interface DDNetServersResponse {
  servers: DDNetServer[];
}

// Parsed server data for internal use
export interface ParsedServer {
  id: string; // Generated from first address
  name: string;
  gameType: string;
  location: string;
  playerCount: number;
  maxPlayers: number;
  mapName: string;
  isPassworded: boolean;
  requiresLogin: boolean;
  isKOG: boolean;
  connectedPlayers: string[];
  addresses: string[];
  version: string;
  ping?: number; // Measured ping in milliseconds, undefined if not measured yet
  pingError?: string; // Error message if ping measurement failed
}

// API Response Types
export interface FriendStatusResponse {
  username: string;
  online: boolean;
  server?: {
    name: string;
    players: number;
    maxPlayers: number;
    gameType: string;
    map?: string; // Add map field
  };
  lastSeen?: string;
}

export interface ServerInfoResponse {
  name: string;
  players: number;
  maxPlayers: number;
  gameType: string;
  map: string;
  isKOG: boolean;
}

// Error Types
export interface APIError {
  message: string;
  code?: string;
  timestamp: Date;
}

export type FriendStatus = 'online' | 'offline' | 'unknown';
export type Theme = 'light' | 'dark' | 'system';

// Activity Event Types
export interface ActivityEvent {
  id: string;
  type: 'online' | 'offline' | 'server_change';
  friendId: string;
  friendName: string;
  timestamp: Date;
  serverName?: string;
  previousServerName?: string;
}

export const ActivityEventSchema = z.object({
  id: z.string(),
  type: z.enum(['online', 'offline', 'server_change']),
  friendId: z.string(),
  friendName: z.string(),
  timestamp: z.date(),
  serverName: z.string().optional(),
  previousServerName: z.string().optional(),
});
