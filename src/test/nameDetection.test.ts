import { describe, it, expect } from 'vitest';
import geographicPingService from '../services/geographicPingService';

describe('Name-Based Region Detection', () => {
  // Access the private method for testing
  const getRegionFromName = (name: string) => {
    // Use reflection to access private method
    return (geographicPingService as any).getServerRegionFromName(name);
  };

  describe('High Priority Patterns', () => {
    it('should detect USA from explicit USA patterns', () => {
      expect(
        getRegionFromName('[A] |*KoG*| USA2 #3 - Solo Gores [kog.tw]')
      ).toBe('usa');
      expect(getRegionFromName('USA Server')).toBe('usa');
      expect(getRegionFromName('US1 Server')).toBe('usa');
      expect(getRegionFromName('America Server')).toBe('usa');
      expect(getRegionFromName('NA Server')).toBe('usa');
    });

    it('should detect EU from explicit EU patterns', () => {
      expect(getRegionFromName('[GER] Novice Server')).toBe('eu');
      expect(getRegionFromName('EU Server')).toBe('eu');
      expect(getRegionFromName('Germany Server')).toBe('eu');
      expect(getRegionFromName('POL Server')).toBe('eu');
      expect(getRegionFromName('France Server')).toBe('eu');
    });
  });

  describe('False Positive Prevention', () => {
    it('should NOT detect regions from gaming terms containing country codes', () => {
      // "Gores" contains "es" but should not match Spain
      expect(getRegionFromName('Solo Gores Server')).toBeNull();
      expect(getRegionFromName('Brutal Gores Map')).toBeNull();

      // "Desert" contains "es" but should not match Spain
      expect(getRegionFromName('Desert Map')).toBeNull();

      // "Test" contains "es" but should not match Spain
      expect(getRegionFromName('Test Server')).toBeNull();

      // "Moderate" contains "de" but should not match Germany
      expect(getRegionFromName('Moderate Server')).toBeNull();
    });

    it('should require explicit patterns when gaming terms are present', () => {
      // Even with gaming terms, explicit country indicators should work
      expect(getRegionFromName('[USA] Gores Server')).toBe('usa');
      expect(getRegionFromName('(GER) Desert Map')).toBe('eu');
      expect(getRegionFromName('BRA #5 - Brutal')).toBe('sa');
    });
  });

  describe('Numbered Server Formats', () => {
    it('should detect USA from numbered formats', () => {
      expect(getRegionFromName('USA1 Server')).toBe('usa');
      expect(getRegionFromName('USA2 Server')).toBe('usa');
      expect(getRegionFromName('USA#1 Server')).toBe('usa');
      expect(getRegionFromName('USA#2 Server')).toBe('usa');
      expect(getRegionFromName('US1 Server')).toBe('usa');
      expect(getRegionFromName('US#3 Server')).toBe('usa');
      expect(getRegionFromName('NA1 Server')).toBe('usa');
    });

    it('should detect EU from numbered formats', () => {
      expect(getRegionFromName('GER1 Server')).toBe('eu');
      expect(getRegionFromName('GER2 Server')).toBe('eu');
      expect(getRegionFromName('GER#1 Server')).toBe('eu');
      expect(getRegionFromName('GER#5 Server')).toBe('eu');
      expect(getRegionFromName('POL1 Server')).toBe('eu');
      expect(getRegionFromName('POL#2 Server')).toBe('eu');
      expect(getRegionFromName('FRA1 Server')).toBe('eu');
      expect(getRegionFromName('RUS#1 Server')).toBe('eu');
    });

    it('should detect Asia from numbered formats', () => {
      expect(getRegionFromName('SGP1 Server')).toBe('as');
      expect(getRegionFromName('SGP2 Server')).toBe('as');
      expect(getRegionFromName('SGP#1 Server')).toBe('as');
      expect(getRegionFromName('SGP#3 Server')).toBe('as');
      expect(getRegionFromName('CHN1 Server')).toBe('as');
      expect(getRegionFromName('CHN#2 Server')).toBe('as');
      expect(getRegionFromName('JPN1 Server')).toBe('as');
      expect(getRegionFromName('KOR#1 Server')).toBe('as');
    });

    it('should detect South America from numbered formats', () => {
      expect(getRegionFromName('BRA1 Server')).toBe('sa');
      expect(getRegionFromName('BRA2 Server')).toBe('sa');
      expect(getRegionFromName('BRA#1 Server')).toBe('sa');
      expect(getRegionFromName('BRA#5 Server')).toBe('sa');
      expect(getRegionFromName('ARG1 Server')).toBe('sa');
      expect(getRegionFromName('ARG#2 Server')).toBe('sa');
      expect(getRegionFromName('CHL1 Server')).toBe('sa');
    });
  });

  describe('Real DDNet Server Examples', () => {
    it('should correctly identify the problematic server name', () => {
      // The exact problematic case from the screenshot
      expect(
        getRegionFromName('[A] |*KoG*| USA2 #3 - Solo Gores [kog.tw]')
      ).toBe('usa');
    });

    it('should correctly identify Bahrain servers as Asia', () => {
      // Test various Bahrain server name formats
      expect(getRegionFromName('DDNet Bahrain - Novice')).toBe('as');
      expect(getRegionFromName('DDNet Bahrain - Brutal')).toBe('as');
      expect(getRegionFromName('Bahrain Server')).toBe('as');
      expect(getRegionFromName('BHR Server')).toBe('as');
      expect(getRegionFromName('BHR1 Server')).toBe('as');
      expect(getRegionFromName('BHR#2 Server')).toBe('as');
    });

    it('should correctly identify Brazilian servers as South America', () => {
      // Test the exact server names from the screenshot
      expect(getRegionFromName('[*KoG*] BRA #2 - Hard Gores [kog.tw]')).toBe(
        'sa'
      );
      expect(getRegionFromName('[*KoG*] BRA #6 - Hard Gores [kog.tw]')).toBe(
        'sa'
      );
      expect(getRegionFromName('[*KoG*] BRA #3 - Main Gores [kog.tw]')).toBe(
        'sa'
      );
      expect(getRegionFromName('[*KoG*] BRA #1 - Main Gores [kog.tw]')).toBe(
        'sa'
      );
      expect(getRegionFromName('[*KoG*] BRA #4 - Easy Gores [kog.tw]')).toBe(
        'sa'
      );
      expect(getRegionFromName('[*KoG*] BRA #5 - Hard Gores [kog.tw]')).toBe(
        'sa'
      );
    });
  });
});
