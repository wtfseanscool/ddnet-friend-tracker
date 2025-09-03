/**
 * Text safety utilities for handling user input with special characters
 */

/**
 * Escapes HTML special characters to prevent XSS attacks
 * while preserving the original characters for display
 */
export function escapeHtml(text: string): string {
  const htmlEscapeMap: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
  };

  return text.replace(/[&<>"'/]/g, (match) => htmlEscapeMap[match]);
}

/**
 * Validates that a username is safe for use in the application
 * Allows all printable characters but limits length
 */
export function validateUsername(username: string): {
  isValid: boolean;
  error?: string;
} {
  // Trim whitespace
  const trimmed = username.trim();

  // Check length
  if (trimmed.length === 0) {
    return { isValid: false, error: 'Username is required' };
  }

  if (trimmed.length > 15) {
    return { isValid: false, error: 'Username must be 15 characters or less' };
  }

  // Check for control characters (but allow all printable characters including special ones)
  // Control characters are ASCII 0-31 and 127 (DEL)
  const hasControlChars = /[\x00-\x1F\x7F]/.test(trimmed);
  if (hasControlChars) {
    return {
      isValid: false,
      error: 'Username contains invalid control characters',
    };
  }

  return { isValid: true };
}

/**
 * Sanitizes username for safe storage and display
 * Removes control characters but preserves all printable special characters
 */
export function sanitizeUsername(username: string): string {
  return username
    .trim()
    .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
    .slice(0, 15); // Ensure max length
}

/**
 * Safely displays username in HTML context
 * Escapes HTML but preserves the visual appearance of special characters
 */
export function displayUsername(username: string): string {
  return escapeHtml(sanitizeUsername(username));
}
