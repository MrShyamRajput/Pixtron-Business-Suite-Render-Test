import { clearAuthTokens, readAuthTokens, refreshTokens } from '../../api/http';

export type Envelope<T> = { item?: T; items?: T[]; timeline_items?: T[]; pagination?: Record<string, number>; [key: string]: any };
const API_URL = (import.meta as any).env?.VITE_INVENTORY_API_URL || 'http://127.0.0.1:8766';

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  const tokens = readAuthTokens();
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (tokens?.accessToken) {
    headers.set('Authorization', `${tokens.tokenType || 'Bearer'} ${tokens.accessToken}`);
  }
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
    });
    if (response.status === 401) {
      const renewed = await refreshTokens();
      if (renewed) {
        headers.set('Authorization', `${renewed.tokenType || 'Bearer'} ${renewed.accessToken}`);
        response = await fetch(`${API_URL}${path}`, { ...init, headers });
      } else {
        clearAuthTokens();
      }
    }
  } catch (error) {
    window.dispatchEvent(new CustomEvent('inventory-api-error', { detail: `Cannot reach the backend at ${API_URL}.` }));
    throw error;
  }
  const text = await response.text();
  let body: any = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { detail: text }; }
  if (!response.ok) {
    const message = typeof body.detail === 'string' ? body.detail : body.message || `Request failed (${response.status})`;
    window.dispatchEvent(new CustomEvent('inventory-api-error', { detail: message }));
    throw new Error(message);
  }
  return body as T;
}

export async function apiAll<T>(path: string): Promise<Envelope<T>> {
  const url = new URL(`${API_URL}${path}`);
  url.searchParams.set('pageSize', '1000');
  const items: T[] = [];
  let page = 1;
  let result: Envelope<T> = {};
  let totalPages = 1;
  do {
    url.searchParams.set('page', String(page));
    result = await api<Envelope<T>>(`${url.pathname}${url.search}`);
    items.push(...(result.items ?? []));
    totalPages = Math.max(1, Number(result.pagination?.total_pages ?? result.pagination?.totalPages ?? 1));
    page += 1;
  } while (page <= totalPages);
  return { ...result, items };
}
export const post = (body: unknown, headers?: HeadersInit): RequestInit => ({ method: 'POST', body: JSON.stringify(body), headers });
export const patch = (body: unknown): RequestInit => ({ method: 'PATCH', body: JSON.stringify(body) });
export const requestKey = () => ({ 'Idempotency-Key': crypto.randomUUID() });
