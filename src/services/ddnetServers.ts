import { ParsedServer, DDNetMapInfo } from '../types';
import logger from '../utils/logger';

class DDNetServersService {
  private readonly apiUrl = 'https://master1.ddnet.org/ddnet/15/servers.json';
  private cachedServers: ParsedServer[] = [];
  private lastFetch: number = 0;
  private readonly cacheTimeout = 30000; // 30 seconds

  async getServers(forceRefresh = false): Promise<ParsedServer[]> {
    const now = Date.now();

    // Return cached data if still fresh
    if (
      !forceRefresh &&
      this.cachedServers.length > 0 &&
      now - this.lastFetch < this.cacheTimeout
    ) {
      return this.cachedServers;
    }

    try {
      const response = await fetch(this.apiUrl);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      // The API returns { servers: [...] }
      if (data && Array.isArray(data.servers)) {
        this.cachedServers = this.parseServers(data.servers);
      } else {
        logger.warn('Unexpected API response format:', data);
        this.cachedServers = [];
      }

      this.lastFetch = now;

      return this.cachedServers;
    } catch (error) {
      logger.error('Failed to fetch DDNet servers:', error);

      // Return cached data if available, otherwise empty array
      return this.cachedServers;
    }
  }

  async findFriendServers(
    friendUsernames: string[]
  ): Promise<Map<string, ParsedServer>> {
    const servers = await this.getServers();
    const friendServerMap = new Map<string, ParsedServer>();

    // Normalize friend usernames for comparison
    const normalizedFriends = friendUsernames.map((name) =>
      this.normalizeUsername(name)
    );

    for (const server of servers) {
      for (const playerName of server.connectedPlayers) {
        const normalizedPlayer = this.normalizeUsername(playerName);

        // Check if this player matches any of our friends
        const friendIndex = normalizedFriends.findIndex((friend) =>
          this.isUsernameMatch(friend, normalizedPlayer)
        );

        if (friendIndex !== -1) {
          const originalFriendName = friendUsernames[friendIndex];
          friendServerMap.set(originalFriendName, server);
        }
      }
    }

    return friendServerMap;
  }

  async getServerByName(serverName: string): Promise<ParsedServer | null> {
    const servers = await this.getServers();
    return (
      servers.find((server) =>
        server.name.toLowerCase().includes(serverName.toLowerCase())
      ) || null
    );
  }

  getKOGServers(): ParsedServer[] {
    return this.cachedServers.filter((server) => server.isKOG);
  }

  getServersByGameType(gameType: string): ParsedServer[] {
    return this.cachedServers.filter((server) =>
      server.gameType.toLowerCase().includes(gameType.toLowerCase())
    );
  }

  private parseServers(rawServers: any[]): ParsedServer[] {
    if (!Array.isArray(rawServers)) {
      logger.warn('Expected array of servers, got:', typeof rawServers);
      return [];
    }

    return rawServers
      .map((server) => this.parseServer(server))
      .filter(Boolean) as ParsedServer[];
  }

  private parseServer(server: any): ParsedServer | null {
    try {
      const info = server.info;

      // Generate unique ID from first address
      const serverId = this.generateServerId(server.addresses[0]);

      // Parse map info
      const mapName =
        typeof info.map === 'string'
          ? info.map
          : (info.map as DDNetMapInfo).name;

      // Parse connected players from clients string
      const connectedPlayers = this.parseConnectedPlayers(info.clients);

      // Determine if it's a KOG server
      const isKOG = this.isKOGServer(info.name);

      return {
        id: serverId,
        name: info.name,
        gameType: info.game_type,
        location: server.location,
        playerCount: connectedPlayers.length,
        maxPlayers: info.max_players,
        mapName,
        isPassworded: info.passworded,
        requiresLogin: info.requires_login || false,
        isKOG,
        connectedPlayers,
        addresses: server.addresses,
        version: info.version,
      };
    } catch (error) {
      logger.warn('Failed to parse server:', server, error);
      return null;
    }
  }

  private parseConnectedPlayers(clients: any): string[] {
    if (!clients) {
      return [];
    }

    // Handle different client data formats
    if (typeof clients === 'string') {
      // Old format: space-separated string
      if (clients.trim() === '') {
        return [];
      }

      return clients
        .split(/\s+/)
        .map((name) => name.trim())
        .filter((name) => name.length > 0);
    } else if (Array.isArray(clients)) {
      // New format: array of client objects
      return clients
        .map((client) => {
          if (typeof client === 'string') {
            return client;
          } else if (client && typeof client.name === 'string') {
            return client.name;
          } else if (client && typeof client.username === 'string') {
            return client.username;
          }
          return null;
        })
        .filter((name) => name && name.length > 0) as string[];
    }

    return [];
  }

  private isKOGServer(serverName: string): boolean {
    // KOG servers specifically have "kog.tw" in their name
    return serverName.toLowerCase().includes('kog.tw');
  }

  private generateServerId(address: string): string {
    // Extract IP and port from address like "tw-0.6+udp://185.223.31.160:8709"
    const match = address.match(/\/\/([^:]+):(\d+)/);
    if (match) {
      return `${match[1]}:${match[2]}`;
    }

    // Fallback to full address
    return address;
  }

  private normalizeUsername(username: string): string {
    // Remove common decorative characters and normalize case
    return username
      .toLowerCase()
      .replace(/^\[D\]\s*/, '') // Remove [D] dummy prefix
      .replace(/[^\w\s\u4e00-\u9fff]/g, '') // Remove special chars but keep Chinese characters
      .trim();
  }

  private isUsernameMatch(friend: string, player: string): boolean {
    // Exact match after normalization
    if (friend === player) {
      return true;
    }

    // Handle common DDNet name patterns
    // Remove [D] prefix (dummy/spectator indicator)
    const cleanPlayer = player.replace(/^\[D\]\s*/, '');
    const cleanFriend = friend.replace(/^\[D\]\s*/, '');

    if (cleanFriend === cleanPlayer) {
      return true;
    }

    // Check if one is contained in the other (for partial matches)
    // Require minimum length to avoid false positives
    if (cleanFriend.length >= 4 && cleanPlayer.length >= 4) {
      return (
        cleanFriend.includes(cleanPlayer) || cleanPlayer.includes(cleanFriend)
      );
    }

    // For shorter names, require exact match to avoid false positives
    return false;
  }

  // Get statistics about servers
  getServerStats(): {
    totalServers: number;
    totalPlayers: number;
    kogServers: number;
    ddnetServers: number;
    regions: Map<string, number>;
  } {
    const stats = {
      totalServers: this.cachedServers.length,
      totalPlayers: this.cachedServers.reduce(
        (sum, server) => sum + server.playerCount,
        0
      ),
      kogServers: this.cachedServers.filter((s) => s.isKOG).length,
      ddnetServers: this.cachedServers.filter((s) => !s.isKOG).length,
      regions: new Map<string, number>(),
    };

    // Count servers by region
    for (const server of this.cachedServers) {
      const region = server.location.split(':')[0]; // e.g., "eu" from "eu:de"
      stats.regions.set(region, (stats.regions.get(region) || 0) + 1);
    }

    return stats;
  }

  // Clear cache (useful for testing or manual refresh)
  clearCache(): void {
    this.cachedServers = [];
    this.lastFetch = 0;
  }
}

export default new DDNetServersService();
