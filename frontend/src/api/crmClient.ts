import { readAuthTokens, refreshTokens } from './http';

export const CRM_API_BASE_URL =
  (import.meta.env.VITE_CRM_API_BASE_URL || '').replace(/\/$/, '');

export interface CrmResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CrmPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export async function checkCrmConnection(signal?: AbortSignal): Promise<void> {
  const response = await fetch(`${CRM_API_BASE_URL}/api/v1/health`, { signal });
  if (!response.ok) throw new Error(`CRM backend returned ${response.status}`);
  const health: { data?: { status?: string } } = await response.json();
  if (health.data?.status !== 'healthy') throw new Error('CRM backend health check failed');
}

export async function crmFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readAuthTokens()?.accessToken;
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = `${CRM_API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  let res = await fetch(url, {
    ...init,
    headers,
  });
  if (res.status === 401 && token) {
    const renewed = await refreshTokens();
    if (renewed) {
      headers.set('Authorization', `Bearer ${renewed.accessToken}`);
      res = await fetch(url, { ...init, headers });
    }
  }
  if (!res.ok) {
    let message = `CRM API ${res.status}: ${res.statusText}`;
    try {
      const error: { message?: string; detail?: string } = await res.json();
      message = error.message || error.detail || message;
    } catch {
      // Keep the HTTP status when the server did not return JSON.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function downloadCrmCsv(path: string, filename: string): Promise<void> {
  const token = readAuthTokens()?.accessToken;
  const url = `${CRM_API_BASE_URL}${path}`;
  let response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (response.status === 401 && token) {
    const renewed = await refreshTokens();
    if (renewed) response = await fetch(url, { headers: { Authorization: `Bearer ${renewed.accessToken}` } });
  }
  if (!response.ok) throw new Error(`CRM export failed: ${response.status}`);
  const blobUrl = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(blobUrl);
}
