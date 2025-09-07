import { ParsedServer } from '../types';
import logger from '../utils/logger';

/**
 * Geographic ping service that provides realistic ping estimates based on server location
 * This approach uses geographic distance and known network characteristics to estimate latency
 */
class GeographicPingService {
  private cache = new Map<string, { ping: number; timestamp: number }>();
  private regionCache = new Map<string, string | null>(); // Cache region detection results
  private readonly cacheTimeout = 300000; // 5 minutes
  private userLocation: string | null = null;

  // Known approximate latencies between regions (in milliseconds)
  private readonly regionLatencies = new Map<string, Map<string, number>>([
    // From USA
    [
      'usa',
      new Map([
        ['usa', 25], // Within USA
        ['eu', 120], // USA to Europe (transatlantic)
        ['as', 180], // USA to Asia (transpacific)
        ['au', 200], // USA to Australia
        ['sa', 150], // USA to South America
        ['af', 200], // USA to Africa
      ]),
    ],
    // From Europe
    [
      'eu',
      new Map([
        ['usa', 120], // Europe to USA
        ['eu', 25], // Within Europe
        ['as', 150], // Europe to Asia
        ['au', 250], // Europe to Australia
        ['sa', 200], // Europe to South America
        ['af', 100], // Europe to Africa
      ]),
    ],
    // From Asia
    [
      'as',
      new Map([
        ['usa', 180], // Asia to USA
        ['eu', 150], // Asia to Europe
        ['as', 25], // Within Asia
        ['au', 100], // Asia to Australia
        ['sa', 250], // Asia to South America
        ['af', 200], // Asia to Africa
      ]),
    ],
    // From Australia
    [
      'au',
      new Map([
        ['usa', 200], // Australia to USA
        ['eu', 250], // Australia to Europe
        ['as', 100], // Australia to Asia
        ['au', 25], // Within Australia
        ['sa', 300], // Australia to South America
        ['af', 250], // Australia to Africa
      ]),
    ],
    // From South America
    [
      'sa',
      new Map([
        ['usa', 150], // South America to USA
        ['eu', 200], // South America to Europe
        ['as', 250], // South America to Asia
        ['au', 300], // South America to Australia
        ['sa', 25], // Within South America
        ['af', 250], // South America to Africa
      ]),
    ],
    // From Africa
    [
      'af',
      new Map([
        ['usa', 200], // Africa to USA
        ['eu', 100], // Africa to Europe
        ['as', 200], // Africa to Asia
        ['au', 250], // Africa to Australia
        ['sa', 250], // Africa to South America
        ['af', 25], // Within Africa
      ]),
    ],
  ]);

  // Map DDNet location codes to regions
  private readonly locationToRegion = new Map<string, string>([
    // === CONTINENT CODES (Primary DDNet Format) ===
    ['na', 'usa'], // North America -> USA region
    ['eu', 'eu'], // Europe -> Europe region
    ['as', 'as'], // Asia -> Asia region
    ['af', 'af'], // Africa -> Africa region
    ['oc', 'au'], // Oceania -> Australia region
    ['sa', 'sa'], // South America -> South America region

    // === NORTH AMERICA / USA ===
    ['usa', 'usa'],
    ['us', 'usa'],
    ['can', 'usa'], // Canada -> USA region (similar latency)
    ['canada', 'usa'],
    ['mx', 'usa'], // Mexico -> USA region (similar latency)
    ['mexico', 'usa'],

    // === EUROPE ===
    ['ger', 'eu'],
    ['de', 'eu'],
    ['germany', 'eu'],
    ['fra', 'eu'],
    ['fr', 'eu'],
    ['france', 'eu'],
    ['pol', 'eu'],
    ['pl', 'eu'],
    ['poland', 'eu'],
    ['rus', 'eu'],
    ['ru', 'eu'],
    ['russia', 'eu'],
    ['ukr', 'eu'],
    ['ua', 'eu'],
    ['ukraine', 'eu'],
    ['tur', 'eu'],
    ['tr', 'eu'],
    ['turkey', 'eu'],
    ['uk', 'eu'],
    ['gb', 'eu'],
    ['britain', 'eu'],
    ['nl', 'eu'],
    ['netherlands', 'eu'],
    ['it', 'eu'],
    ['italy', 'eu'],
    ['es', 'eu'],
    ['spain', 'eu'],

    // === ASIA ===
    ['chn', 'as'],
    ['cn', 'as'],
    ['china', 'as'],
    ['kor', 'as'],
    ['kr', 'as'],
    ['korea', 'as'],
    ['sgp', 'as'],
    ['sg', 'as'],
    ['singapore', 'as'],
    ['jpn', 'as'],
    ['jp', 'as'],
    ['japan', 'as'],
    ['ind', 'as'],
    ['in', 'as'],
    ['india', 'as'],
    ['hk', 'as'],
    ['hongkong', 'as'],
    ['tw', 'as'],
    ['taiwan', 'as'],
    ['th', 'as'],
    ['thailand', 'as'],
    ['vn', 'as'],
    ['vietnam', 'as'],
    ['my', 'as'],
    ['malaysia', 'as'],
    ['id', 'as'],
    ['indonesia', 'as'],
    ['ir', 'as'],
    ['iran', 'as'],

    // === AUSTRALIA / OCEANIA ===
    ['aus', 'au'],
    ['au', 'au'],
    ['australia', 'au'],
    ['nz', 'au'],
    ['newzealand', 'au'],

    // === SOUTH AMERICA ===
    ['bra', 'sa'],
    ['br', 'sa'],
    ['brazil', 'sa'],
    ['chl', 'sa'],
    ['cl', 'sa'],
    ['chile', 'sa'],
    ['arg', 'sa'],
    ['ar', 'sa'],
    ['argentina', 'sa'],
    ['co', 'sa'],
    ['colombia', 'sa'],
    ['pe', 'sa'],
    ['peru', 'sa'],
    ['ve', 'sa'],
    ['venezuela', 'sa'],

    // === AFRICA ===
    ['zaf', 'af'],
    ['za', 'af'],
    ['southafrica', 'af'],
    ['eg', 'af'],
    ['egypt', 'af'],
    ['ng', 'af'],
    ['nigeria', 'af'],
  ]);

  /**
   * Initialize the service by detecting user location
   */
  async initialize(): Promise<void> {
    try {
      this.userLocation = await this.detectUserRegion();
      logger.log(
        `GeographicPingService: Detected user location as: ${this.userLocation}`
      );
    } catch (error) {
      logger.warn('Failed to detect user location, defaulting to USA:', error);
      this.userLocation = 'usa';
      logger.log(
        `GeographicPingService: Using fallback location: ${this.userLocation}`
      );
    }
  }

  /**
   * Get ping estimate for a server
   */
  async pingServer(server: ParsedServer): Promise<number> {
    const serverId = server.id;

    // Ensure we have user location first
    if (!this.userLocation) {
      await this.initialize();
    }

    // Check cache first (but only after we have user location)
    const cached = this.cache.get(serverId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.ping;
    }

    const ping = this.calculatePing(server);

    // Cache the result
    this.cache.set(serverId, {
      ping,
      timestamp: Date.now(),
    });

    return ping;
  }

  /**
   * Ping multiple servers
   */
  async pingServers(servers: ParsedServer[]): Promise<Map<string, number>> {
    const results = new Map<string, number>();

    // Ensure we have user location
    if (!this.userLocation) {
      await this.initialize();
    }

    for (const server of servers) {
      try {
        const ping = await this.pingServer(server);
        results.set(server.id, ping);
      } catch (error) {
        logger.warn(`Failed to calculate ping for ${server.id}:`, error);
        results.set(server.id, 100); // Fallback ping
      }
    }

    return results;
  }

  /**
   * Calculate realistic ping based on geographic distance
   */
  private calculatePing(server: ParsedServer): number {
    if (!this.userLocation) {
      logger.warn(
        'GeographicPingService: No user location detected, using fallback'
      );
      return 100; // Fallback
    }

    // First try to get region from server name (more reliable for problematic servers)
    let serverRegion = this.getServerRegionFromName(server.name);

    // If name-based detection fails, fall back to location data
    if (!serverRegion) {
      serverRegion = this.getServerRegion(server.location);
    }

    // Get base latency between regions
    const userRegionLatencies = this.regionLatencies.get(this.userLocation);
    const basePing = userRegionLatencies?.get(serverRegion) || 100;

    // Debug logging
    /*logger.log(
      `GeographicPingService: User=${this.userLocation}, Server="${server.name}" Location=${server.location} -> Region=${serverRegion}, BasePing=${basePing}`
    );*/

    // Add realistic variation (±20ms)
    const variation = (Math.random() - 0.5) * 40;

    // Add small consistent offset based on server ID for stability
    const serverOffset = this.getServerOffset(server.id);

    const finalPing = basePing + variation + serverOffset;

    // Ensure reasonable bounds (15ms minimum, 500ms maximum)
    const result = Math.max(15, Math.min(500, Math.round(finalPing)));

    /*ogger.log(
      `GeographicPingService: Final ping for ${server.id} (${server.location}): ${result}ms`
    );*/

    return result;
  }

  /**
   * Get server region from location string
   */
  private getServerRegion(location: string): string {
    // Parse location like "usa:ny" or "eu:ger"
    const parts = location.toLowerCase().split(':');
    const mainLocation = parts[0];

    const region = this.locationToRegion.get(mainLocation);

    if (!region) {
      logger.warn(
        `GeographicPingService: Unknown location '${location}' -> '${mainLocation}', defaulting to EU`
      );
    }

    return region || 'eu'; // Default to Europe
  }

  /**
   * Get server region from server name (fallback for incorrect location data)
   */
  private getServerRegionFromName(serverName: string): string | null {
    // Check cache first for performance
    const cached = this.regionCache.get(serverName);
    if (cached) {
      return cached;
    }
    const name = serverName.toLowerCase();

    // First check for high-priority explicit patterns (most specific)
    const highPriorityPatterns = [
      // USA patterns - handles USA, USA1, USA2, USA#1, USA#2, etc.
      { pattern: /\busa(?:\d+|#\d+)?\b/, region: 'usa' },
      { pattern: /\bus(?:\d+|#\d+)?\b/, region: 'usa' },
      { pattern: /\bunited\s*states?\b/, region: 'usa' },
      { pattern: /\bamerica(?:\d+|#\d+)?\b/, region: 'usa' },
      { pattern: /\bna(?:\d+|#\d+)?\b/, region: 'usa' }, // North America

      // Europe patterns - handles GER, GER1, GER2, GER#1, GER#2, etc.
      { pattern: /\beu(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\beurope(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bger(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bgermany(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bpol(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bpoland(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bfra(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bfrance(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\brus(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\brussia(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bukr(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bukraine(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\btur(?:\d+|#\d+)?\b/, region: 'eu' },
      { pattern: /\bturkey(?:\d+|#\d+)?\b/, region: 'eu' },

      // Asia patterns - handles SGP, SGP1, SGP#2, CHN1, etc.
      { pattern: /\bas(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\basia(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bsgp(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bsingapore(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bchn(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bchina(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bjpn(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bjapan(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bkor(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bkorea(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bind(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bindia(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bbahrain(?:\d+|#\d+)?\b/, region: 'as' },
      { pattern: /\bbhr(?:\d+|#\d+)?\b/, region: 'as' }, // Bahrain abbreviation

      // South America patterns - handles BRA, BRA1, BRA#2, etc.
      { pattern: /\bsa(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bsouth\s*america(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bbra(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bbrazil(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\barg(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bargentina(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bchl(?:\d+|#\d+)?\b/, region: 'sa' },
      { pattern: /\bchile(?:\d+|#\d+)?\b/, region: 'sa' },

      // Australia patterns - handles AU, AU1, AU#2, etc.
      { pattern: /\bau(?:\d+|#\d+)?\b/, region: 'au' },
      { pattern: /\baustralia(?:\d+|#\d+)?\b/, region: 'au' },
      { pattern: /\boce(?:\d+|#\d+)?\b/, region: 'au' },
      { pattern: /\boceania(?:\d+|#\d+)?\b/, region: 'au' },
    ];

    // Check high-priority patterns first
    for (const { pattern, region } of highPriorityPatterns) {
      if (pattern.test(name)) {
        /*logger.log(
          `GeographicPingService: Detected region from name "${serverName}" -> high-priority pattern "${pattern}" -> region "${region}"`
        );*/
        this.regionCache.set(serverName, region); // Cache the result
        return region;
      }
    }

    // Gaming terms that should NOT be matched (common false positives)
    const excludedTerms = [
      'gores',
      'novice',
      'moderate',
      'brutal',
      'insane',
      'dummy',
      'oldschool',
      'race',
      'fun',
      'solo',
      'team',
      'ddmax',
      'ddrace',
      'block',
      'test',
      'server',
      'ddnet',
      'teeworlds',
      'kog',
      'multeasymap',
      'multimap',
      'desert',
      'forest',
      'winter',
      'summer',
      'spring',
      'autumn',
      'easy',
      'hard',
      'extreme',
      'epic',
      'mega',
      'super',
      'ultra',
      'classic',
      'retro',
      'modern',
      'new',
      'old',
      'fresh',
      'cool',
      'hot',
      'warm',
      'cold',
      'ice',
      'fire',
      'water',
      'earth',
      'air',
      'maps',
      'custom',
      'official',
      'community',
      'public',
      'private',
    ];

    // Check if the name contains excluded gaming terms that might cause false positives
    for (const term of excludedTerms) {
      if (name.includes(term)) {
        // If it contains gaming terms, be more strict about country detection
        // Only allow very explicit country indicators
        const explicitPatterns = [
          // USA patterns: [USA], (USA), USA#1, USA1, USA #2, etc.
          {
            pattern: /\[usa\d*\]|\(usa\d*\)|usa\s*#\d+|\busa\d+\b/,
            region: 'usa',
          },
          { pattern: /\[us\d*\]|\(us\d*\)|us\s*#\d+|\bus\d+\b/, region: 'usa' },

          // Europe patterns: [GER], (GER1), GER#2, GER1, etc.
          {
            pattern: /\[ger\d*\]|\(ger\d*\)|ger\s*#\d+|\bger\d+\b/,
            region: 'eu',
          },
          {
            pattern: /\[pol\d*\]|\(pol\d*\)|pol\s*#\d+|\bpol\d+\b/,
            region: 'eu',
          },
          {
            pattern: /\[fra\d*\]|\(fra\d*\)|fra\s*#\d+|\bfra\d+\b/,
            region: 'eu',
          },
          {
            pattern: /\[rus\d*\]|\(rus\d*\)|rus\s*#\d+|\brus\d+\b/,
            region: 'eu',
          },
          {
            pattern: /\[ukr\d*\]|\(ukr\d*\)|ukr\s*#\d+|\bukr\d+\b/,
            region: 'eu',
          },
          {
            pattern: /\[tur\d*\]|\(tur\d*\)|tur\s*#\d+|\btur\d+\b/,
            region: 'eu',
          },

          // South America patterns: [BRA], (BRA2), BRA#1, etc.
          {
            pattern: /\[bra\d*\]|\(bra\d*\)|bra\s*#\d+|\bbra\d+\b/,
            region: 'sa',
          },
          {
            pattern: /\[arg\d*\]|\(arg\d*\)|arg\s*#\d+|\barg\d+\b/,
            region: 'sa',
          },
          {
            pattern: /\[chl\d*\]|\(chl\d*\)|chl\s*#\d+|\bchl\d+\b/,
            region: 'sa',
          },

          // Asia patterns: [SGP], (SGP1), SGP#2, etc.
          {
            pattern: /\[sgp\d*\]|\(sgp\d*\)|sgp\s*#\d+|\bsgp\d+\b/,
            region: 'as',
          },
          {
            pattern: /\[chn\d*\]|\(chn\d*\)|chn\s*#\d+|\bchn\d+\b/,
            region: 'as',
          },
          {
            pattern: /\[jpn\d*\]|\(jpn\d*\)|jpn\s*#\d+|\bjpn\d+\b/,
            region: 'as',
          },
          {
            pattern: /\[kor\d*\]|\(kor\d*\)|kor\s*#\d+|\bkor\d+\b/,
            region: 'as',
          },
          {
            pattern: /\[ind\d*\]|\(ind\d*\)|ind\s*#\d+|\bind\d+\b/,
            region: 'as',
          },
        ];

        for (const { pattern, region } of explicitPatterns) {
          if (pattern.test(name)) {
            /*logger.log(
              `GeographicPingService: Detected region from name "${serverName}" -> explicit pattern "${pattern}" -> region "${region}" (gaming context)`
            );*/
            this.regionCache.set(serverName, region); // Cache the result
            return region;
          }
        }

        // If it contains gaming terms but no explicit country indicators, skip country detection
        return null;
      }
    }

    // Country/region keywords mapping to regions (for clean server names)
    const countryKeywords = new Map<string, string>([
      // === ASIA ===
      ['india', 'as'],
      ['indian', 'as'],
      ['singapore', 'as'],
      ['singapura', 'as'],
      ['bahrain', 'as'],
      ['china', 'as'],
      ['chinese', 'as'],
      ['japan', 'as'],
      ['japanese', 'as'],
      ['korea', 'as'],
      ['korean', 'as'],
      ['hongkong', 'as'],
      ['hong kong', 'as'],
      ['taiwan', 'as'],
      ['thailand', 'as'],
      ['thai', 'as'],
      ['vietnam', 'as'],
      ['vietnamese', 'as'],
      ['malaysia', 'as'],
      ['malaysian', 'as'],
      ['indonesia', 'as'],
      ['indonesian', 'as'],
      ['iran', 'as'],
      ['iranian', 'as'],
      ['iraq', 'as'],
      ['iraqi', 'as'],
      ['israel', 'as'],
      ['israeli', 'as'],
      ['saudi', 'as'],
      ['emirates', 'as'],
      ['uae', 'as'],
      ['qatar', 'as'],
      ['kuwait', 'as'],
      ['oman', 'as'],
      ['yemen', 'as'],
      ['jordan', 'as'],
      ['lebanon', 'as'],
      ['syria', 'as'],
      ['pakistan', 'as'],
      ['pakistani', 'as'],
      ['bangladesh', 'as'],
      ['sri lanka', 'as'],
      ['nepal', 'as'],
      ['myanmar', 'as'],
      ['cambodia', 'as'],
      ['laos', 'as'],
      ['philippines', 'as'],
      ['filipino', 'as'],

      // === EUROPE ===
      ['turkey', 'eu'],
      ['turkish', 'eu'],
      ['antinet', 'eu'], // ANTİNet Turkey
      ['tur', 'eu'], // Turkey abbreviation
      ['tr', 'eu'], // Turkey 2-letter code
      ['germany', 'eu'],
      ['german', 'eu'],
      ['ger', 'eu'], // Germany abbreviation
      ['deu', 'eu'], // Germany 3-letter code
      ['de', 'eu'], // Germany 2-letter code
      ['france', 'eu'],
      ['french', 'eu'],
      ['fra', 'eu'], // France abbreviation
      ['fr', 'eu'], // France 2-letter code
      ['spain', 'eu'],
      ['spanish', 'eu'],
      ['esp', 'eu'], // Spain abbreviation
      ['es', 'eu'], // Spain 2-letter code
      ['italy', 'eu'],
      ['italian', 'eu'],
      ['ita', 'eu'], // Italy abbreviation
      ['it', 'eu'], // Italy 2-letter code
      ['poland', 'eu'],
      ['polish', 'eu'],
      ['pol', 'eu'], // Poland abbreviation
      ['pl', 'eu'], // Poland 2-letter code
      ['russia', 'eu'],
      ['russian', 'eu'],
      ['rus', 'eu'], // Russia abbreviation
      ['ru', 'eu'], // Russia 2-letter code
      ['ukraine', 'eu'],
      ['ukrainian', 'eu'],
      ['ukr', 'eu'], // Ukraine abbreviation
      ['ua', 'eu'], // Ukraine 2-letter code
      ['netherlands', 'eu'],
      ['dutch', 'eu'],
      ['nld', 'eu'], // Netherlands abbreviation
      ['nl', 'eu'], // Netherlands 2-letter code
      ['belgium', 'eu'],
      ['belgian', 'eu'],
      ['bel', 'eu'], // Belgium abbreviation
      ['be', 'eu'], // Belgium 2-letter code
      ['sweden', 'eu'],
      ['swedish', 'eu'],
      ['swe', 'eu'], // Sweden abbreviation
      ['se', 'eu'], // Sweden 2-letter code
      ['norway', 'eu'],
      ['norwegian', 'eu'],
      ['nor', 'eu'], // Norway abbreviation
      ['no', 'eu'], // Norway 2-letter code
      ['denmark', 'eu'],
      ['danish', 'eu'],
      ['dnk', 'eu'], // Denmark abbreviation
      ['dk', 'eu'], // Denmark 2-letter code
      ['finland', 'eu'],
      ['finnish', 'eu'],
      ['fin', 'eu'], // Finland abbreviation
      ['fi', 'eu'], // Finland 2-letter code
      ['austria', 'eu'],
      ['austrian', 'eu'],
      ['aut', 'eu'], // Austria abbreviation
      ['at', 'eu'], // Austria 2-letter code
      ['switzerland', 'eu'],
      ['swiss', 'eu'],
      ['che', 'eu'], // Switzerland abbreviation
      ['ch', 'eu'], // Switzerland 2-letter code
      ['czech', 'eu'],
      ['czech republic', 'eu'],
      ['cze', 'eu'], // Czech Republic abbreviation
      ['cz', 'eu'], // Czech Republic 2-letter code
      ['slovakia', 'eu'],
      ['slovak', 'eu'],
      ['svk', 'eu'], // Slovakia abbreviation
      ['sk', 'eu'], // Slovakia 2-letter code
      ['hungary', 'eu'],
      ['hungarian', 'eu'],
      ['hun', 'eu'], // Hungary abbreviation
      ['hu', 'eu'], // Hungary 2-letter code
      ['romania', 'eu'],
      ['romanian', 'eu'],
      ['rou', 'eu'], // Romania abbreviation
      ['ro', 'eu'], // Romania 2-letter code
      ['bulgaria', 'eu'],
      ['bulgarian', 'eu'],
      ['bgr', 'eu'], // Bulgaria abbreviation
      ['bg', 'eu'], // Bulgaria 2-letter code
      ['greece', 'eu'],
      ['greek', 'eu'],
      ['grc', 'eu'], // Greece abbreviation
      ['gr', 'eu'], // Greece 2-letter code
      ['portugal', 'eu'],
      ['portuguese', 'eu'],
      ['prt', 'eu'], // Portugal abbreviation
      ['pt', 'eu'], // Portugal 2-letter code
      ['ireland', 'eu'],
      ['irish', 'eu'],
      ['irl', 'eu'], // Ireland abbreviation
      ['ie', 'eu'], // Ireland 2-letter code
      ['scotland', 'eu'],
      ['scottish', 'eu'],
      ['sct', 'eu'], // Scotland abbreviation
      ['wales', 'eu'],
      ['welsh', 'eu'],
      ['wls', 'eu'], // Wales abbreviation
      ['england', 'eu'],
      ['english', 'eu'],
      ['eng', 'eu'], // England abbreviation
      ['britain', 'eu'],
      ['british', 'eu'],
      ['uk', 'eu'],
      ['gbr', 'eu'], // Great Britain abbreviation
      ['gb', 'eu'], // Great Britain 2-letter code
      ['united kingdom', 'eu'],
      ['lithuania', 'eu'],
      ['lithuanian', 'eu'],
      ['ltu', 'eu'], // Lithuania abbreviation
      ['lt', 'eu'], // Lithuania 2-letter code
      ['latvia', 'eu'],
      ['latvian', 'eu'],
      ['lva', 'eu'], // Latvia abbreviation
      ['lv', 'eu'], // Latvia 2-letter code
      ['estonia', 'eu'],
      ['estonian', 'eu'],
      ['est', 'eu'], // Estonia abbreviation
      ['ee', 'eu'], // Estonia 2-letter code
      ['slovenia', 'eu'],
      ['slovenian', 'eu'],
      ['svn', 'eu'], // Slovenia abbreviation
      ['si', 'eu'], // Slovenia 2-letter code
      ['croatia', 'eu'],
      ['croatian', 'eu'],
      ['hrv', 'eu'], // Croatia abbreviation
      ['hr', 'eu'], // Croatia 2-letter code
      ['serbia', 'eu'],
      ['serbian', 'eu'],
      ['srb', 'eu'], // Serbia abbreviation
      ['rs', 'eu'], // Serbia 2-letter code
      ['bosnia', 'eu'],
      ['bosnian', 'eu'],
      ['bih', 'eu'], // Bosnia abbreviation
      ['ba', 'eu'], // Bosnia 2-letter code
      ['montenegro', 'eu'],
      ['mne', 'eu'], // Montenegro abbreviation
      ['me', 'eu'], // Montenegro 2-letter code
      ['albania', 'eu'],
      ['albanian', 'eu'],
      ['alb', 'eu'], // Albania abbreviation
      ['al', 'eu'], // Albania 2-letter code
      ['macedonia', 'eu'],
      ['macedonian', 'eu'],
      ['mkd', 'eu'], // Macedonia abbreviation
      ['mk', 'eu'], // Macedonia 2-letter code
      ['moldova', 'eu'],
      ['moldovan', 'eu'],
      ['mda', 'eu'], // Moldova abbreviation
      ['md', 'eu'], // Moldova 2-letter code
      ['belarus', 'eu'],
      ['belarusian', 'eu'],
      ['blr', 'eu'], // Belarus abbreviation
      ['by', 'eu'], // Belarus 2-letter code
      ['iceland', 'eu'],
      ['icelandic', 'eu'],
      ['isl', 'eu'], // Iceland abbreviation
      ['is', 'eu'], // Iceland 2-letter code
      ['luxembourg', 'eu'],
      ['lux', 'eu'], // Luxembourg abbreviation
      ['lu', 'eu'], // Luxembourg 2-letter code
      ['malta', 'eu'],
      ['maltese', 'eu'],
      ['mlt', 'eu'], // Malta abbreviation
      ['mt', 'eu'], // Malta 2-letter code
      ['cyprus', 'eu'],
      ['cypriot', 'eu'],
      ['cyp', 'eu'], // Cyprus abbreviation
      ['cy', 'eu'], // Cyprus 2-letter code

      // === SOUTH AMERICA ===
      ['brazil', 'sa'],
      ['brazilian', 'sa'],
      ['brasil', 'sa'],
      ['argentina', 'sa'],
      ['argentinian', 'sa'],
      ['chile', 'sa'],
      ['chilean', 'sa'],
      ['colombia', 'sa'],
      ['colombian', 'sa'],
      ['peru', 'sa'],
      ['peruvian', 'sa'],
      ['venezuela', 'sa'],
      ['venezuelan', 'sa'],
      ['ecuador', 'sa'],
      ['ecuadorian', 'sa'],
      ['bolivia', 'sa'],
      ['bolivian', 'sa'],
      ['uruguay', 'sa'],
      ['uruguayan', 'sa'],
      ['paraguay', 'sa'],
      ['paraguayan', 'sa'],
      ['guyana', 'sa'],
      ['suriname', 'sa'],

      // === NORTH AMERICA ===
      ['usa', 'usa'],
      ['america', 'usa'],
      ['american', 'usa'],
      ['united states', 'usa'],
      ['canada', 'usa'],
      ['canadian', 'usa'],
      // === NORTH AMERICA ===
      ['usa', 'usa'],
      ['united states', 'usa'],
      ['america', 'usa'],
      ['american', 'usa'],
      ['us', 'usa'], // USA 2-letter code
      ['canada', 'usa'],
      ['canadian', 'usa'],
      ['can', 'usa'], // Canada abbreviation
      ['ca', 'usa'], // Canada 2-letter code
      ['mexico', 'usa'],
      ['mexican', 'usa'],
      ['mex', 'usa'], // Mexico abbreviation
      ['mx', 'usa'], // Mexico 2-letter code

      // === AFRICA ===
      ['south africa', 'af'],
      ['african', 'af'],
      ['zaf', 'af'], // South Africa abbreviation
      ['za', 'af'], // South Africa 2-letter code
      ['egypt', 'af'],
      ['egyptian', 'af'],
      ['egy', 'af'], // Egypt abbreviation
      ['eg', 'af'], // Egypt 2-letter code
      ['nigeria', 'af'],
      ['nigerian', 'af'],
      ['nga', 'af'], // Nigeria abbreviation
      ['ng', 'af'], // Nigeria 2-letter code
      ['kenya', 'af'],
      ['kenyan', 'af'],
      ['ken', 'af'], // Kenya abbreviation
      ['ke', 'af'], // Kenya 2-letter code
      ['morocco', 'af'],
      ['moroccan', 'af'],
      ['mar', 'af'], // Morocco abbreviation
      ['ma', 'af'], // Morocco 2-letter code
      ['algeria', 'af'],
      ['algerian', 'af'],
      ['dza', 'af'], // Algeria abbreviation
      ['dz', 'af'], // Algeria 2-letter code
      ['tunisia', 'af'],
      ['tunisian', 'af'],
      ['tun', 'af'], // Tunisia abbreviation
      ['tn', 'af'], // Tunisia 2-letter code
      ['libya', 'af'],
      ['libyan', 'af'],
      ['lby', 'af'], // Libya abbreviation
      ['ly', 'af'], // Libya 2-letter code
      ['ethiopia', 'af'],
      ['ethiopian', 'af'],
      ['eth', 'af'], // Ethiopia abbreviation
      ['et', 'af'], // Ethiopia 2-letter code
      ['ghana', 'af'],
      ['ghanaian', 'af'],
      ['gha', 'af'], // Ghana abbreviation
      ['gh', 'af'], // Ghana 2-letter code

      // === AUSTRALIA/OCEANIA ===
      ['australia', 'au'],
      ['australian', 'au'],
      ['aus', 'au'], // Australia abbreviation
      ['au', 'au'], // Australia 2-letter code
      ['new zealand', 'au'],
      ['zealand', 'au'],
      ['kiwi', 'au'],
      ['nzl', 'au'], // New Zealand abbreviation
      ['nz', 'au'], // New Zealand 2-letter code
      ['oceania', 'au'],
      ['pacific', 'au'],
    ]);

    // Check for country/region keywords in server name (with word boundaries)
    for (const [keyword, region] of countryKeywords) {
      // Create word boundary regex for the keyword
      const wordBoundaryPattern = new RegExp(
        `\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`
      );

      if (wordBoundaryPattern.test(name)) {
        logger.log(
          `GeographicPingService: Detected region from name "${serverName}" -> keyword "${keyword}" -> region "${region}"`
        );
        this.regionCache.set(serverName, region); // Cache the result
        return region;
      }
    }

    // No region detected from name
    this.regionCache.set(serverName, null); // Cache the null result too
    return null;
  }

  /**
   * Get consistent offset for server (for stable results)
   */
  private getServerOffset(serverId: string): number {
    let hash = 0;
    for (let i = 0; i < serverId.length; i++) {
      const char = serverId.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    // Convert to ±10ms offset
    return (Math.abs(hash) % 21) - 10;
  }

  /**
   * Detect user's region using multiple methods
   */
  private async detectUserRegion(): Promise<string> {
    // Method 1: Try timezone detection
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const region = this.timezoneToRegion(timezone);
      if (region) {
        return region;
      }
    } catch (error) {
      // Timezone detection failed
    }

    // Method 2: Try language detection
    try {
      const language = navigator.language || navigator.languages?.[0];
      const region = this.languageToRegion(language);
      if (region) {
        return region;
      }
    } catch (error) {
      // Language detection failed
    }

    // Method 3: Try a simple IP geolocation service (if available)
    try {
      const response = await fetch('https://ipapi.co/json/', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const data = await response.json();
        const region = this.countryToRegion(data.country_code);
        if (region) {
          return region;
        }
      }
    } catch (error) {
      // IP geolocation failed (expected in many cases)
    }

    // Default to USA if all methods fail
    return 'usa';
  }

  /**
   * Convert timezone to region
   */
  private timezoneToRegion(timezone: string): string | null {
    const tz = timezone.toLowerCase();

    if (
      tz.includes('america') ||
      tz.includes('new_york') ||
      tz.includes('chicago') ||
      tz.includes('denver') ||
      tz.includes('los_angeles')
    ) {
      return 'usa';
    }

    if (
      tz.includes('europe') ||
      tz.includes('london') ||
      tz.includes('paris') ||
      tz.includes('berlin') ||
      tz.includes('moscow')
    ) {
      return 'eu';
    }

    if (
      tz.includes('asia') ||
      tz.includes('tokyo') ||
      tz.includes('shanghai') ||
      tz.includes('seoul') ||
      tz.includes('singapore')
    ) {
      return 'as';
    }

    if (
      tz.includes('australia') ||
      tz.includes('sydney') ||
      tz.includes('melbourne')
    ) {
      return 'au';
    }

    return null;
  }

  /**
   * Convert language to region
   */
  private languageToRegion(language: string): string | null {
    const lang = language.toLowerCase();

    if (lang.startsWith('en-us') || lang.startsWith('es-us')) {
      return 'usa';
    }

    if (
      lang.startsWith('en-gb') ||
      lang.startsWith('de') ||
      lang.startsWith('fr') ||
      lang.startsWith('es') ||
      lang.startsWith('it') ||
      lang.startsWith('ru') ||
      lang.startsWith('pl')
    ) {
      return 'eu';
    }

    if (
      lang.startsWith('zh') ||
      lang.startsWith('ja') ||
      lang.startsWith('ko') ||
      lang.startsWith('hi')
    ) {
      return 'as';
    }

    if (lang.startsWith('en-au')) {
      return 'au';
    }

    return null;
  }

  /**
   * Convert country code to region
   */
  private countryToRegion(countryCode: string): string | null {
    const code = countryCode?.toLowerCase();

    if (code === 'us' || code === 'ca' || code === 'mx') {
      return 'usa';
    }

    const europeanCountries = [
      'gb',
      'de',
      'fr',
      'es',
      'it',
      'nl',
      'pl',
      'ru',
      'ua',
      'tr',
      'se',
      'no',
      'dk',
      'fi',
    ];
    if (europeanCountries.includes(code)) {
      return 'eu';
    }

    const asianCountries = [
      'cn',
      'jp',
      'kr',
      'sg',
      'in',
      'th',
      'vn',
      'my',
      'id',
    ];
    if (asianCountries.includes(code)) {
      return 'as';
    }

    if (code === 'au' || code === 'nz') {
      return 'au';
    }

    const southAmericanCountries = ['br', 'ar', 'cl', 'co', 've', 'pe'];
    if (southAmericanCountries.includes(code)) {
      return 'sa';
    }

    return null;
  }

  /**
   * Get user's detected region
   */
  getUserRegion(): string | null {
    return this.userLocation;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    this.regionCache.clear(); // Also clear region detection cache
  }

  /**
   * Force reinitialize (clear cache and re-detect location)
   */
  async forceReinitialize(): Promise<void> {
    this.cache.clear();
    this.userLocation = null;
    await this.initialize();
  }

  /**
   * Force set user location for debugging
   */
  forceSetUserLocation(location: string): void {
    logger.log(
      `GeographicPingService: Force setting user location to: ${location}`
    );
    this.userLocation = location;
    this.cache.clear();
  }

  /**
   * Get cached ping
   */
  getCachedPing(serverId: string): number | null {
    const cached = this.cache.get(serverId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.ping;
    }
    return null;
  }

  /**
   * Public method to get region from server name (for flag display)
   */
  getRegionFromServerName(serverName: string): string {
    // First try to get region from server name (more reliable)
    let region = this.getServerRegionFromName(serverName);

    // If name-based detection fails, return a default based on common patterns
    if (!region) {
      // Try some basic fallback detection
      const name = serverName.toLowerCase();
      if (
        name.includes('ger') ||
        name.includes('eu') ||
        name.includes('pol') ||
        name.includes('fra') ||
        name.includes('rus')
      ) {
        region = 'eu';
      } else if (
        name.includes('usa') ||
        name.includes('na') ||
        name.includes('america')
      ) {
        region = 'usa';
      } else if (
        name.includes('bra') ||
        name.includes('arg') ||
        name.includes('chl') ||
        name.includes('sa')
      ) {
        region = 'sa';
      } else if (
        name.includes('sgp') ||
        name.includes('chn') ||
        name.includes('jpn') ||
        name.includes('kor') ||
        name.includes('as') ||
        name.includes('bahrain')
      ) {
        region = 'as';
      } else if (name.includes('au') || name.includes('australia')) {
        region = 'au';
      } else {
        region = 'eu'; // Default fallback
      }
    }

    return region;
  }
}

const geographicPingServiceInstance = new GeographicPingService();

// Add debug function to window for testing
if (typeof window !== 'undefined') {
  (window as any).debugGeographicPing = {
    forceSetLocation: (location: string) =>
      geographicPingServiceInstance.forceSetUserLocation(location),
    getUserLocation: () => geographicPingServiceInstance.getUserRegion(),
    clearCache: () => geographicPingServiceInstance.clearCache(),
    reinitialize: () => geographicPingServiceInstance.forceReinitialize(),
  };
}

export default geographicPingServiceInstance;
