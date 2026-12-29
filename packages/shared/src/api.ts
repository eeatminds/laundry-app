import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// On the web the apps are served by the same server, so the address is empty.
// Phones need the full address: set EXPO_PUBLIC_API_URL when building. A phone app built
// without it is a test app: it asks for the address when it starts (see connect.tsx).
const FIXED = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
export const asksServer = Platform.OS !== 'web' && !FIXED;
const SERVER_KEY = 'server';
let base = FIXED;
export const server = () => base;
export const absolute = (path?: string | null) => (path ? `${base}${path}` : undefined);

/** Reads the address typed earlier. Needed before any request in a test app. */
export async function loadServer() {
  if (asksServer && !base) base = (await AsyncStorage.getItem(SERVER_KEY)) || '';
  return base;
}
export async function saveServer(address: string) {
  base = address;
  await AsyncStorage.setItem(SERVER_KEY, address);
}
/** "192.168.1.5" becomes "http://192.168.1.5:4000", and "my-shop.com" becomes "https://my-shop.com". */
export function cleanAddress(typed: string) {
  const [, scheme = '', host = ''] = typed.trim().replace(/\s+/g, '').match(/^(https?:\/\/)?([^/]*)/i) || [];
  if (!host) return '';
  const home = /^(\d+\.\d+\.\d+\.\d+|localhost)(:\d+)?$/i.test(host);
  return `${(scheme || (home || /:\d+$/.test(host) ? 'http://' : 'https://')).toLowerCase()}${host.toLowerCase()}${home && !/:\d+$/.test(host) ? ':4000' : ''}`;
}
export async function reaches(address: string) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(`${address}/health`, { signal: stop.signal });
    return r.ok && Boolean((await r.json()).ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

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
    res = await fetch(`${base}/api${path}`, {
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
