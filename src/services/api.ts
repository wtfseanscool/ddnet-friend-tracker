import {
  FriendStatusResponse,
  ServerInfoResponse,
  ParsedServer,
} from '../types';
import ddnetServersService from './ddnetServers';
import logger from '../utils/logger';

// Mock data for testing
const MOCK_SERVERS = [
  {
    name: 'DDNet GER',
    players: 45,
    maxPlayers: 64,
    gameType: 'DDraceNetwork',
    isKOG: false,
  },
  {
    name: 'DDNet USA',
    players: 32,
    maxPlayers: 64,
    gameType: 'DDraceNetwork',
    isKOG: false,
  },
  {
    name: 'KOG Server #1',
    players: 28,
    maxPlayers: 32,
    gameType: 'King of Gores',
    isKOG: true,
  },
  {
    name: 'KOG Server #2',
    players: 15,
    maxPlayers: 32,
    gameType: 'King of Gores',
    isKOG: true,
  },
  {
    name: 'DDNet RUS',
    players: 38,
    maxPlayers: 64,
    gameType: 'DDraceNetwork',
    isKOG: false,
  },
];

const MOCK_FRIENDS = [
  'nameless tee',
  'brainless tee',
  'broken',
  'Ryozuki',
  'deen',
  'heinrich5991',
  'Learath2',
  'fokkonaut',
  'ChillerDragon',
  'Jupstar',
];

class DDNetAPIService {
  private baseUrl = 'https://ddnet.tw/status';
  private mockMode = false; // Use real DDNet API

  async getFriendStatus(username: string): Promise<FriendStatusResponse> {
    // Simulate network delay
    await this.delay(Math.random() * 1000 + 500);

    if (this.mockMode) {
      return this.getMockFriendStatus(username);
    }

    try {
      // Use the real DDNet servers API to find friend
      const friendServerMap = await ddnetServersService.findFriendServers([
        username,
      ]);
      const server = friendServerMap.get(username);

      if (server) {
        return {
          username,
          online: true,
          server: {
            name: server.name,
            players: server.playerCount,
            maxPlayers: server.maxPlayers,
            gameType: server.gameType,
            map: server.mapName, // Add the actual map name
          },
        };
      } else {
        return {
          username,
          online: false,
          lastSeen: undefined, // We don't have historical data
        };
      }
    } catch (error) {
      logger.warn(
        `Failed to fetch status for ${username}, falling back to mock:`,
        error
      );

      // Fallback to mock data if real API fails
      return this.getMockFriendStatus(username);
    }
  }

  async getFriendStatuses(
    usernames: string[]
  ): Promise<Map<string, FriendStatusResponse>> {
    logger.log('📡 API: getFriendStatuses called with:', usernames);

    if (this.mockMode) {
      logger.log('🎭 API: Using mock mode');
      // Use mock mode - call individual getFriendStatus for each username
      const statusMap = new Map<string, FriendStatusResponse>();

      for (const username of usernames) {
        try {
          const status = await this.getFriendStatus(username);
          statusMap.set(username, status);
          logger.log(`👤 API: Mock status for ${username}:`, status);
        } catch (err) {
          logger.warn(
            `❌ API: Failed to get mock status for ${username}:`,
            err
          );
          statusMap.set(username, {
            username,
            online: false,
            lastSeen: undefined,
          });
        }
      }

      logger.log(
        '✅ API: Mock statuses completed, returning:',
        statusMap.size,
        'friends'
      );
      return statusMap;
    }

    try {
      const friendServerMap =
        await ddnetServersService.findFriendServers(usernames);
      const statusMap = new Map<string, FriendStatusResponse>();

      for (const username of usernames) {
        const server = friendServerMap.get(username);

        if (server) {
          statusMap.set(username, {
            username,
            online: true,
            server: {
              name: server.name,
              players: server.playerCount,
              maxPlayers: server.maxPlayers,
              gameType: server.gameType,
              map: server.mapName, // Add the actual map name
            },
          });
        } else {
          statusMap.set(username, {
            username,
            online: false,
            lastSeen: undefined,
          });
        }
      }

      return statusMap;
    } catch (error) {
      logger.warn(
        'Failed to fetch friend statuses, falling back to individual calls:',
        error
      );

      // Fallback to individual calls
      const statusMap = new Map<string, FriendStatusResponse>();

      for (const username of usernames) {
        try {
          const status = await this.getFriendStatus(username);
          statusMap.set(username, status);
        } catch (err) {
          logger.warn(`Failed to get status for ${username}:`, err);
          statusMap.set(username, {
            username,
            online: false,
            lastSeen: undefined,
          });
        }
      }

      return statusMap;
    }
  }

  async getServerInfo(serverId: string): Promise<ServerInfoResponse> {
    await this.delay(Math.random() * 500 + 200);

    if (this.mockMode) {
      return this.getMockServerInfo(serverId);
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/server/${encodeURIComponent(serverId)}`
      );

      if (!response.ok) {
        throw new APIError(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return this.transformServerResponse(data);
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      throw new APIError(
        `Failed to fetch server info: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async searchServers(query?: string): Promise<ServerInfoResponse[]> {
    try {
      const servers = await ddnetServersService.getServers();
      let filteredServers = servers;

      if (query) {
        const lowerQuery = query.toLowerCase();
        filteredServers = servers.filter(
          (server) =>
            server.name.toLowerCase().includes(lowerQuery) ||
            server.gameType.toLowerCase().includes(lowerQuery) ||
            server.mapName.toLowerCase().includes(lowerQuery)
        );
      }

      return filteredServers.map((server) => ({
        name: server.name,
        players: server.playerCount,
        maxPlayers: server.maxPlayers,
        gameType: server.gameType,
        map: server.mapName,
        isKOG: server.isKOG,
      }));
    } catch (error) {
      logger.warn('Failed to search servers, falling back to mock:', error);
      return this.getMockServers(query);
    }
  }

  async getAllServers(): Promise<ParsedServer[]> {
    return ddnetServersService.getServers();
  }

  async refreshServers(): Promise<ParsedServer[]> {
    return ddnetServersService.getServers(true);
  }

  getServerStats() {
    return ddnetServersService.getServerStats();
  }

  // Mock implementations
  private getMockFriendStatus(username: string): FriendStatusResponse {
    // Simulate some friends being offline
    const isOnline = Math.random() > 0.3;

    if (!isOnline) {
      return {
        username,
        online: false,
        lastSeen: new Date(
          Date.now() - Math.random() * 86400000 * 7
        ).toISOString(), // Random time in last week
      };
    }

    const server =
      MOCK_SERVERS[Math.floor(Math.random() * MOCK_SERVERS.length)];

    return {
      username,
      online: true,
      server: {
        name: server.name,
        players: server.players,
        maxPlayers: server.maxPlayers,
        gameType: server.gameType,
        map: this.getRandomMap(server.isKOG), // Add mock map name
      },
    };
  }

  private getMockServerInfo(serverId: string): ServerInfoResponse {
    const server =
      MOCK_SERVERS.find((s) => s.name === serverId) || MOCK_SERVERS[0];

    return {
      name: server.name,
      players: server.players + Math.floor(Math.random() * 5) - 2, // Slight variation
      maxPlayers: server.maxPlayers,
      gameType: server.gameType,
      map: this.getRandomMap(server.isKOG),
      isKOG: server.isKOG,
    };
  }

  private getMockServers(query?: string): ServerInfoResponse[] {
    let servers = MOCK_SERVERS;

    if (query) {
      servers = servers.filter(
        (s) =>
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          s.gameType.toLowerCase().includes(query.toLowerCase())
      );
    }

    return servers.map((server) => ({
      name: server.name,
      players: server.players + Math.floor(Math.random() * 10) - 5,
      maxPlayers: server.maxPlayers,
      gameType: server.gameType,
      map: this.getRandomMap(server.isKOG),
      isKOG: server.isKOG,
    }));
  }

  private getRandomMap(isKOG: boolean): string {
    const ddnetMaps = [
      'Multeasymap',
      'LearnToPlay',
      'Sunny Side Up',
      'Camouflage',
      'Kobra',
      'Kobra 2',
    ];
    const kogMaps = [
      'CityDrag',
      'Aip-Gores',
      'Hardcore',
      'Fireball',
      'Aim 1.0',
      'Drag-House',
    ];

    const maps = isKOG ? kogMaps : ddnetMaps;
    return maps[Math.floor(Math.random() * maps.length)];
  }

  private transformServerResponse(data: any): ServerInfoResponse {
    return {
      name: data.name,
      players: data.players || 0,
      maxPlayers: data.maxPlayers || 64,
      gameType: data.gameType || 'DDraceNetwork',
      map: data.map || 'Unknown',
      isKOG:
        data.gameType?.toLowerCase().includes('kog') ||
        data.name?.toLowerCase().includes('kog') ||
        false,
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Utility method to generate mock data for testing
  generateMockFriends(count: number = 10): string[] {
    const friends = [];
    for (let i = 0; i < count; i++) {
      friends.push(
        MOCK_FRIENDS[i % MOCK_FRIENDS.length] +
          (i >= MOCK_FRIENDS.length
            ? ` ${Math.floor(i / MOCK_FRIENDS.length) + 1}`
            : '')
      );
    }
    return friends;
  }

  // Error simulation for testing
  simulateError(
    errorType: 'network' | 'server' | 'timeout' = 'network'
  ): never {
    switch (errorType) {
      case 'network':
        throw new APIError('Network connection failed');
      case 'server':
        throw new APIError('Server returned error 500');
      case 'timeout':
        throw new APIError('Request timeout');
      default:
        throw new APIError('Unknown error occurred');
    }
  }
}

// Custom error class
class APIError extends Error {
  constructor(
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export { DDNetAPIService, APIError };
export default new DDNetAPIService();
