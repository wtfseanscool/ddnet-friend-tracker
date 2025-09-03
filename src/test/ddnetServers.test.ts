import { describe, it, expect, beforeEach } from 'vitest';
import ddnetServersService from '../services/ddnetServers';

describe('DDNet Servers Service', () => {
  beforeEach(() => {
    // Clear cache before each test
    ddnetServersService.clearCache();
  });

  it('should fetch and parse servers from DDNet API', async () => {
    const servers = await ddnetServersService.getServers();

    expect(Array.isArray(servers)).toBe(true);
    expect(servers.length).toBeGreaterThan(0);

    // Check that servers have required properties
    const firstServer = servers[0];
    expect(firstServer).toHaveProperty('id');
    expect(firstServer).toHaveProperty('name');
    expect(firstServer).toHaveProperty('gameType');
    expect(firstServer).toHaveProperty('location');
    expect(firstServer).toHaveProperty('playerCount');
    expect(firstServer).toHaveProperty('maxPlayers');
    expect(firstServer).toHaveProperty('mapName');
    expect(firstServer).toHaveProperty('connectedPlayers');
    expect(Array.isArray(firstServer.connectedPlayers)).toBe(true);
  }, 10000); // 10 second timeout for API call

  it('should identify KOG servers correctly', async () => {
    await ddnetServersService.getServers(); // Populate cache
    const kogServers = ddnetServersService.getKOGServers();

    expect(Array.isArray(kogServers)).toBe(true);

    // All KOG servers should be marked as KOG
    kogServers.forEach((server) => {
      expect(server.isKOG).toBe(true);
    });
  });

  it('should find friends on servers', async () => {
    const servers = await ddnetServersService.getServers();

    // Find a server with players
    const serverWithPlayers = servers.find(
      (s) => s.connectedPlayers.length > 0
    );

    if (serverWithPlayers) {
      const playerName = serverWithPlayers.connectedPlayers[0];
      const friendServerMap = await ddnetServersService.findFriendServers([
        playerName,
      ]);

      expect(friendServerMap.has(playerName)).toBe(true);
      expect(friendServerMap.get(playerName)).toBeDefined();
    }
  });

  it('should cache server data', async () => {
    // First call should fetch from API
    const servers1 = await ddnetServersService.getServers();

    // Second call should use cache (should be faster)
    const startTime = Date.now();
    const servers2 = await ddnetServersService.getServers();
    const endTime = Date.now();

    expect(servers1).toEqual(servers2);
    expect(endTime - startTime).toBeLessThan(100); // Should be very fast from cache
  });

  it('should provide server statistics', async () => {
    await ddnetServersService.getServers(); // Populate cache
    const stats = ddnetServersService.getServerStats();

    expect(stats).toHaveProperty('totalServers');
    expect(stats).toHaveProperty('totalPlayers');
    expect(stats).toHaveProperty('kogServers');
    expect(stats).toHaveProperty('ddnetServers');
    expect(stats).toHaveProperty('regions');

    expect(stats.totalServers).toBeGreaterThan(0);
    expect(stats.totalPlayers).toBeGreaterThanOrEqual(0);
    expect(stats.kogServers).toBeGreaterThanOrEqual(0);
    expect(stats.ddnetServers).toBeGreaterThanOrEqual(0);
    expect(stats.regions instanceof Map).toBe(true);
  });
});
