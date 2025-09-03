import { describe, it, expect } from 'vitest';
import {
  validateUsername,
  sanitizeUsername,
  displayUsername,
  escapeHtml,
} from './textSafety';

describe('textSafety utilities', () => {
  describe('validateUsername', () => {
    it('should accept valid usernames with special characters', () => {
      const validUsernames = [
        'Player123',
        'User_Name',
        'Test-Player',
        'Player@123',
        'User#Name',
        'Test$Player',
        'Player%123',
        'User^Name',
        'Test&Player',
        'Player*123',
        'User(Name)',
        'Test+Player',
        'Player=123',
        'User[Name]',
        'Test{Player}',
        'Player|123',
        'User\\Name',
        'Test:Player',
        'Player;123',
        'User"Name"',
        "Test'Player",
        'Player<123>',
        'User,Name',
        'Test.Player',
        'Player?123',
        'User/Name',
        'Test~Player',
        'Player`123',
        'User!Name',
      ];

      validUsernames.forEach((username) => {
        const result = validateUsername(username);
        expect(result.isValid).toBe(true);
        expect(result.error).toBeUndefined();
      });
    });

    it('should reject usernames that are too long', () => {
      const longUsername = 'ThisUsernameIsTooLong';
      const result = validateUsername(longUsername);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Username must be 15 characters or less');
    });

    it('should reject empty usernames', () => {
      const result = validateUsername('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Username is required');
    });

    it('should reject usernames with control characters', () => {
      const usernameWithControlChar = 'User\x00Name';
      const result = validateUsername(usernameWithControlChar);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Username contains invalid control characters');
    });

    it('should accept exactly 15 character usernames', () => {
      const username15 = '123456789012345';
      const result = validateUsername(username15);
      expect(result.isValid).toBe(true);
    });
  });

  describe('sanitizeUsername', () => {
    it('should remove control characters', () => {
      const input = 'User\x00Name\x1F';
      const result = sanitizeUsername(input);
      expect(result).toBe('UserName');
    });

    it('should trim whitespace', () => {
      const input = '  UserName  ';
      const result = sanitizeUsername(input);
      expect(result).toBe('UserName');
    });

    it('should limit to 15 characters', () => {
      const input = 'ThisUsernameIsTooLong';
      const result = sanitizeUsername(input);
      expect(result).toBe('ThisUsernameIsT');
      expect(result.length).toBe(15);
    });

    it('should preserve special characters', () => {
      const input = 'User@#$%^&*()';
      const result = sanitizeUsername(input);
      expect(result).toBe('User@#$%^&*()');
    });
  });

  describe('escapeHtml', () => {
    it('should escape HTML special characters', () => {
      const input = '<script>alert("xss")</script>';
      const result = escapeHtml(input);
      expect(result).toBe(
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;'
      );
    });

    it('should escape ampersands', () => {
      const input = 'User&Name';
      const result = escapeHtml(input);
      expect(result).toBe('User&amp;Name');
    });

    it('should preserve safe characters', () => {
      const input = 'UserName123';
      const result = escapeHtml(input);
      expect(result).toBe('UserName123');
    });
  });

  describe('displayUsername', () => {
    it('should sanitize and escape usernames', () => {
      const input = '<script>User\x00Name</script>';
      const result = displayUsername(input);
      // Should remove control char, limit to 15 chars, then escape HTML
      expect(result).toBe('&lt;script&gt;UserNam');
    });

    it('should handle normal usernames', () => {
      const input = 'UserName123';
      const result = displayUsername(input);
      expect(result).toBe('UserName123');
    });
  });
});
