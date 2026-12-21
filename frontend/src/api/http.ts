export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionId?: string;
  userId?: string;
  tenantId?: string;
  tokenType?: string;
}

const STORAGE_KEY = 'pixtron.auth.v1';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;
  constructor(
    message: string,
    status: number,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function storage(remember = false): Storage {
  return remember ? window.localStorage : window.sessionStorage;
}

export function readAuthTokens(): AuthTokens | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthTokens;
    return parsed.accessToken ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthTokens(tokens: AuthTokens, remember = false): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
  storage(remember).setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function clearAuthTokens(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
}

async function decodeResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const record = body && typeof body === 'object' ? body as Record<string, unknown> : undefined;
    const safeMessage = (value: unknown): string | undefined => {
      if (typeof value === 'string' && value.trim()) return value.trim();
      if (Array.isArray(value)) {
        const details = value.map((item) => {
          if (!item || typeof item !== 'object') return undefined;
          const entry = item as Record<string, unknown>;
          const text = typeof entry.msg === 'string' ? entry.msg : undefined;
          const location = Array.isArray(entry.loc)
            ? entry.loc.filter((part): part is string | number => typeof part === 'string' || typeof part === 'number').slice(1).join('.')
            : '';
          return text ? (location ? `${location}: ${text}` : text) : undefined;
        }).filter((item): item is string => Boolean(item));
        return details.length ? details.join('; ') : undefined;
      }
      if (value && typeof value === 'object') {
        const nested = value as Record<string, unknown>;
        return safeMessage(nested.message) ?? safeMessage(nested.detail) ?? safeMessage(nested.error);
      }
      return undefined;
    };
    const message = safeMessage(record?.message) ?? safeMessage(record?.detail) ?? safeMessage(record?.error) ?? response.statusText ?? 'Request failed';
    throw new ApiError(message, response.status, body);
  }

  if (body && typeof body === 'object' && 'data' in body && 'success' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

let refreshRequest: Promise<AuthTokens | null> | null = null;

export async function refreshTokens(): Promise<AuthTokens | null> {
  const current = readAuthTokens();
  if (!current?.refreshToken || !current.sessionId || !current.userId) return null;
  if (!refreshRequest) {
    refreshRequest = (async () => {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: current.sessionId,
          user_id: current.userId,
          ...(current.tenantId ? { tenant_id: current.tenantId } : {}),
          refresh_token: current.refreshToken,
        }),
      });
      const result = await decodeResponse<Record<string, unknown>>(response);
      const accessToken = String(result.access_token ?? '');
      const refreshTokenValue = String(result.refresh_token ?? current.refreshToken);
      if (!accessToken) return null;
      const next: AuthTokens = {
        ...current,
        accessToken,
        refreshToken: refreshTokenValue,
        tokenType: String(result.token_type ?? current.tokenType ?? 'Bearer'),
        expiresAt: typeof result.expires_in === 'number' ? Date.now() + result.expires_in * 1000 : current.expiresAt,
        sessionId: String(result.session_id ?? current.sessionId),
        userId: String(result.user_id ?? current.userId),
        tenantId: String(result.tenant_id ?? current.tenantId ?? ''),
      };
      saveAuthTokens(next, Boolean(window.localStorage.getItem(STORAGE_KEY)));
      return next;
    })().catch(() => null).finally(() => {
      refreshRequest = null;
    });
  }
  return refreshRequest;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  auth?: boolean;
  retryUnauthorized?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, auth = true, retryUnauthorized = true, headers: suppliedHeaders, ...init } = options;
  const headers = new Headers(suppliedHeaders);
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const tokens = auth ? readAuthTokens() : null;
  if (tokens?.accessToken) headers.set('Authorization', `${tokens.tokenType || 'Bearer'} ${tokens.accessToken}`);

  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...init,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });

  if (response.status === 401 && auth && retryUnauthorized) {
    const refreshed = await refreshTokens();
    if (refreshed) return apiRequest<T>(path, { ...options, retryUnauthorized: false });
    clearAuthTokens();
  }

  return decodeResponse<T>(response);
}

export async function apiRawRequest(path: string, init: RequestInit = {}, retryUnauthorized = true): Promise<Response> {
  const headers = new Headers(init.headers);
  const tokens = readAuthTokens();
  if (tokens?.accessToken) headers.set('Authorization', `${tokens.tokenType || 'Bearer'} ${tokens.accessToken}`);
  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers });
  if (response.status === 401 && retryUnauthorized) {
    const renewed = await refreshTokens();
    if (renewed) return apiRawRequest(path, init, false);
  }
  if (!response.ok) await decodeResponse(response);
  return response;
}

