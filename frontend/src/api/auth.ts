import { apiRequest, clearAuthTokens, saveAuthTokens, type AuthTokens } from './http';

export interface LoginResult extends Record<string, unknown> {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  session_id?: string;
  user_id?: string;
  tenant_id?: string;
  next_step?: string;
  challenge_id?: string;
}

export interface AuthUser extends Record<string, unknown> {
  id?: string;
  user_id?: string;
  name?: string;
  full_name?: string;
  username?: string;
  email?: string;
  employee_id?: string | null;
}

export function hasRenewalOnlyAccess(): boolean {
  try {
    const raw = window.sessionStorage.getItem('pixtron.auth.v1');
    if (!raw) return false;
    const token = (JSON.parse(raw) as AuthTokens).accessToken;
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>;
    return payload.type === 'renewal';
  } catch {
    return false;
  }
}

export async function login(email: string, password: string, remember: boolean): Promise<LoginResult> {
  clearAuthTokens();
  const result = await apiRequest<LoginResult>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });

  if (result?.next_step && !['authenticated', 'complete', 'completed'].includes(result.next_step)) return result;

  if (!result?.access_token) {
    throw new Error('The sign-in response did not include an access token.');
  }

  const tokens: AuthTokens = {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    tokenType: result.token_type || 'Bearer',
    expiresAt: typeof result.expires_in === 'number' ? Date.now() + result.expires_in * 1000 : undefined,
    sessionId: result.session_id,
    userId: result.user_id,
    tenantId: result.tenant_id,
  };
  saveAuthTokens(tokens, remember);
  return result;
}

export async function enrollMfa(challengeId: string): Promise<string> {
  const result = await apiRequest<{ provisioning_uri: string }>('/auth/mfa/enroll', {
    method: 'POST', auth: false, body: { challenge_id: challengeId },
  });
  return result.provisioning_uri;
}

export async function verifyMfa(challengeId: string, code: string, remember: boolean): Promise<LoginResult> {
  const result = await apiRequest<LoginResult>('/auth/mfa/verify', {
    method: 'POST', auth: false, body: { challenge_id: challengeId, code },
  });
  if (!result.access_token) throw new Error('MFA verification did not issue an access token.');
  const payload = JSON.parse(atob(result.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, string>;
  saveAuthTokens({
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    tokenType: result.token_type || 'Bearer',
    expiresAt: typeof result.expires_in === 'number' ? Date.now() + result.expires_in * 1000 : undefined,
    sessionId: payload.sid, userId: payload.sub, tenantId: payload.tenant_id,
  }, result.next_step === 'renewal_authenticated' ? false : remember);
  return result;
}

export async function setupPassword(token: string, password: string): Promise<void> {
  await apiRequest('/auth/password/setup', { method: 'POST', auth: false, body: { token, password } });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await apiRequest('/auth/password/reset', { method: 'POST', auth: false, body: { token, password } });
}

export async function getCurrentUser(): Promise<AuthUser> {
  return apiRequest<AuthUser>('/auth/me');
}

export async function logout(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST', retryUnauthorized: false });
  } finally {
    clearAuthTokens();
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiRequest('/auth/password/forgot', {
    method: 'POST',
    auth: false,
    body: { email },
  });
}



