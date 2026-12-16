const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64URL_22_REGEX = /^[A-Za-z0-9_-]{22}$/;

/**
 * Converts a standard 36-char UUID into a 22-char Base64URL string.
 */
export function uuidToSlug(uuid: string): string {
  if (!UUID_REGEX.test(uuid)) {
    throw new Error('Invalid UUID format');
  }
  const hex = uuid.replace(/-/g, '');
  return Buffer.from(hex, 'hex').toString('base64url');
}

/**
 * Converts a 22-char Base64URL slug back into a standard 36-char UUID.
 * Returns null if the slug is invalid or tampered with.
 */
export function slugToUuid(slug: string): string | null {
  if (!BASE64URL_22_REGEX.test(slug)) {
    return null;
  }

  const hex = Buffer.from(slug, 'base64url').toString('hex');
  if (hex.length !== 32) {
    return null;
  }

  const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  
  // Ensure strict round-trip consistency (prevents trailing bit malleability in Base64)
  return uuidToSlug(uuid) === slug ? uuid : null;
}
