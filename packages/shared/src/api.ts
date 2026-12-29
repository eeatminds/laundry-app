import { Platform } from 'react-native';

// On the web the apps are served by the same server, so the address is empty.
// Phones need the full address: set EXPO_PUBLIC_API_URL when building.
export const API = (process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web' ? '' : 'http://localhost:4000')).replace(/\/+$/, '');
export const absolute = (path?: string | null) => (path ? `${API}${path}` : undefined);

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let token: string | null = null;
let onLoggedOut: () => void = () => {};
export const setToken = (t: string | null) => { token = t; };
export const getToken = () => token;
export const whenLoggedOut = (fn: () => void) => { onLoggedOut = fn; };

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const used = token;
  let res: Response;
  try {
    res = await fetch(`${API}/api${path}`, {
      method,
      headers: { ...(used ? { Authorization: `Bearer ${used}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && used && used === token) onLoggedOut();
    throw new ApiError(data.error || 'Something went wrong. Please try again.', res.status, data.code);
  }
  return data;
}
export const get = <T = any>(path: string) => api<T>(path);
export const post = <T = any>(path: string, body: unknown = {}) => api<T>(path, 'POST', body);
export const patch = <T = any>(path: string, body: unknown) => api<T>(path, 'PATCH', body);
export const put = <T = any>(path: string, body: unknown) => api<T>(path, 'PUT', body);
export const del = <T = any>(path: string, body: unknown = {}) => api<T>(path, 'DELETE', body);
