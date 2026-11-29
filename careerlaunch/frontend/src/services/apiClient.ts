const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function resolveApiBaseUrl(
  configuredUrl: string | undefined = import.meta.env.VITE_API_BASE_URL,
  pageHostname: string | undefined = typeof window !== 'undefined'
    ? window.location.hostname
    : undefined,
): string {
  if (configuredUrl !== undefined) {
    const trimmed = configuredUrl.trim();
    if (trimmed === '' || trimmed === '/') {
      return '';
    }
  }

  const configured = configuredUrl?.trim().replace(/\/+$/, '') || 'http://localhost:8001';
  if (!pageHostname) {
    return configured;
  }

  const normalizedPageHost = pageHostname.trim().toLowerCase();
  try {
    const targetHost = new URL(configured).hostname.toLowerCase();
    if (LOOPBACK_HOSTS.has(targetHost) && !LOOPBACK_HOSTS.has(normalizedPageHost)) {
      return '';
    }
  } catch {
    // Keep non-URL relative/custom prefixes as-is
  }

  return configured;
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function extractErrorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: string | Array<{msg?: string}>;
    };
    if (typeof body.detail === 'string' && body.detail.trim().length > 0) {
      return body.detail;
    }
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      const messages = body.detail
        .map((item) => item.msg)
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }
  } catch {
    // Response body is not JSON
  }
  return `Request failed with status ${response.status} ${response.statusText}`.trim();
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorDetail(response));
  }

  return (await response.json()) as T;
}

export async function apiPost<TResponse, TBody>(
  path: string,
  body: TBody,
  signal?: AbortSignal,
): Promise<TResponse> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorDetail(response));
  }

  return (await response.json()) as TResponse;
}
