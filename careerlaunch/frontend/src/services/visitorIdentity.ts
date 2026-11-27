export const VISITOR_ID_STORAGE_KEY = 'careerlaunch_visitor_id';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_V4_PATTERN.test(value.trim());
}

export function generateAnonymousUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex
      .slice(6, 8)
      .join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
  }

  throw new Error('Secure crypto API is unavailable for generating visitor UUID.');
}

/**
 * Returns a persistent anonymous UUID stored in localStorage.
 * Never uses user email or PII as the experiment identity.
 */
export function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (isValidUuid(existing)) {
      return existing.trim();
    }

    const freshId = generateAnonymousUuid();
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, freshId);
    return freshId;
  } catch {
    return generateAnonymousUuid();
  }
}
