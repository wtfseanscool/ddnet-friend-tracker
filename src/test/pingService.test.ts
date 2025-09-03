import { describe, it, expect, beforeEach } from 'vitest';
import pingService from '../services/pingService';
import { ParsedServer } from '../types';

describe('Ping Service', () => {
  beforeEach(() => {
    // Clear cache before each test
    pingService.clearCache();
  });

  const mockServer: ParsedServer = {
    id: 'test-server',
    name: 'Test Server',
    gameType: 'DDrace',
    location: 'eu:de',
    playerCount: 5,
    maxPlayers: 64,
    mapName: 'Kobra',
    isPassworded: false,
    requiresLogin: false,
    isKOG: false,
    connectedPlayers: ['player1', 'player2'],
    addresses: ['tw-0.6+udp://185.223.31.160:8709'],
    version: '0.6.4',
  };

  it('should measure ping for a server', async () => {
    const ping = await pingService.pingServer(mockServer);

    expect(typeof ping).toBe('number');
    expect(ping).toBeGreaterThan(0);
    expect(ping).toBeLessThan(5000); // Should be less than 5 seconds
  }, 10000); // 10 second timeout

  it('should cache ping results', async () => {
    // First ping
    const ping1 = await pingService.pingServer(mockServer);

    // Second ping should use cache (should be the same)
    const ping2 = await pingService.pingServer(mockServer);

    expect(ping1).toBe(ping2);
  });

  it('should return cached ping when available', () => {
    // No cached ping initially
    expect(pingService.getCachedPing(mockServer.id)).toBeNull();

    // After pinging, should have cached result
    return pingService.pingServer(mockServer).then(() => {
      const cachedPing = pingService.getCachedPing(mockServer.id);
      expect(cachedPing).not.toBeNull();
      expect(typeof cachedPing).toBe('number');
    });
  });

  it('should ping multiple servers', async () => {
    const servers: ParsedServer[] = [
      mockServer,
      {
        ...mockServer,
        id: 'test-server-2',
        name: 'Test Server 2',
        addresses: ['tw-0.6+udp://192.168.1.1:8709'],
      },
    ];

    const results = await pingService.pingServers(servers);

    expect(results.size).toBe(2);
    expect(results.has('test-server')).toBe(true);
    expect(results.has('test-server-2')).toBe(true);

    for (const [serverId, result] of results) {
      expect(result.serverId).toBe(serverId);
      expect(typeof result.ping).toBe('number');
      expect(typeof result.timestamp).toBe('number');
    }
  }, 15000); // 15 second timeout for multiple servers

  it('should clear cache', async () => {
    // Ping a server to populate cache
    await pingService.pingServer(mockServer);
    expect(pingService.getCachedPing(mockServer.id)).not.toBeNull();

    // Clear cache
    pingService.clearCache();
    expect(pingService.getCachedPing(mockServer.id)).toBeNull();
  });

  it('should handle invalid server addresses gracefully', async () => {
    const invalidServer: ParsedServer = {
      ...mockServer,
      addresses: ['invalid-address'],
    };

    // Should not throw, but return estimated ping based on location
    const ping = await pingService.pingServer(invalidServer);
    expect(typeof ping).toBe('number');
    expect(ping).toBeGreaterThan(0);
  });
});
