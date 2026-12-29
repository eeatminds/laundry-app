// Who is logged in, live updates from the server, and the two hooks every screen uses:
// useApi (load and keep fresh) and useAction (do something, show the error if it fails).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { ApiError, api, get, post, server, setToken, whenLoggedOut } from './api';
import { useHush, useToast } from './feedback';
import { currentPushToken, registerPush } from './push';

export type AppKind = 'customer' | 'driver';
type Session = {
  app: AppKind; ready: boolean; token: string | null; me: any; config: any; tick: number;
  login: (token: string) => Promise<void>; logout: () => Promise<void>; refreshMe: () => Promise<void>;
};
const Ctx = createContext<Session>(null as any);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ app, children }: { app: AppKind; children: ReactNode }) {
  const key = `token.${app}`;
  const [ready, setReady] = useState(false);
  const [token, put] = useState<string | null>(null);
  const [me, setMe] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [tick, setTick] = useState(0);

  const drop = useCallback(async () => {
    setToken(null);
    put(null);
    setMe(null);
    await AsyncStorage.removeItem(key);
  }, [key]);
  const refreshMe = useCallback(async () => setMe(await get('/me')), []);
  const login = useCallback(async (t: string) => {
    setToken(t);
    await AsyncStorage.setItem(key, t);
    await refreshMe();
    put(t);
  }, [key, refreshMe]);
  const logout = useCallback(async () => {
    await post('/logout', { pushToken: currentPushToken() }).catch(() => {});
    await drop();
  }, [drop]);

  useEffect(() => {
    whenLoggedOut(drop);
    let alive = true;
    (async () => {
      const load = async () => {
        try { const c = await get('/config'); if (alive) setConfig(c); } catch { if (alive) setTimeout(load, 4000); }
      };
      load();
      const saved = await AsyncStorage.getItem(key);
      if (saved) {
        setToken(saved);
        try {
          const who = await get('/me');
          if (!alive) return;
          setMe(who);
          put(saved);
        } catch (e) {
          // Offline: stay logged in, screens will retry. A refused token has already been dropped.
          if (alive && (e as ApiError).status !== 401) put(saved);
        }
      }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [key, drop]);

  useEffect(() => {
    if (token) registerPush();
  }, [token]);

  // Live updates. The server only says "something changed"; screens then load again.
  useEffect(() => {
    if (!token) return;
    let ws: WebSocket | null = null;
    let timer: any;
    let wait = 1000;
    let closed = false;
    const bump = () => { setTick((n) => n + 1); refreshMe().catch(() => {}); };
    const open = () => {
      if (closed) return;
      const base = server() || (Platform.OS === 'web' ? window.location.origin : '');
      ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws`);
      ws.onopen = () => ws?.send(JSON.stringify({ token }));
      ws.onmessage = (e) => {
        wait = 1000;
        if (String(e.data).includes('changed')) bump();
      };
      ws.onclose = () => {
        if (closed) return;
        timer = setTimeout(open, wait);
        wait = Math.min(wait * 2, 30000);
      };
    };
    open();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') bump(); });
    return () => { closed = true; clearTimeout(timer); ws?.close(); sub.remove(); };
  }, [token, refreshMe]);

  const value = useMemo(() => ({ app, ready, token, me, config, tick, login, logout, refreshMe }), [app, ready, token, me, config, tick, login, logout, refreshMe]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Loads `path`, and again when the server says something changed, on focus, and every `poll` ms. */
export function useApi<T = any>(path: string | null, { poll = 30000 }: { poll?: number } = {}) {
  const { tick } = useSession();
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({ path: null, data: null, error: '' });
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    try {
      const data = await api<T>(path);
      if (n === seq.current) setState({ path, data, error: '' });
    } catch (e) {
      if (n === seq.current) setState((s) => ({ path, data: s.path === path ? s.data : null, error: (e as Error).message }));
    }
  }, [path]);
  useEffect(() => { load(); }, [load, tick]);
  useFocusEffect(useCallback(() => {
    load();
    const t = setInterval(load, poll);
    return () => clearInterval(t);
  }, [load, poll]));
  const same = state.path === path;
  return {
    data: same ? state.data : null, error: same ? state.error : '', loading: Boolean(path) && (!same || (!state.data && !state.error)), reload: load,
    setData: (data: T) => { seq.current++; setState({ path, data, error: '' }); },
  };
}

/** `run(fn)` shows a message when fn fails and reports whether something is in progress. */
export function useAction() {
  const toast = useToast();
  const hush = useHush();
  const [busy, setBusy] = useState('');
  const lock = useRef(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, name = 'busy'): Promise<T | undefined> => {
    if (lock.current) return undefined;
    lock.current = true;
    hush();
    setBusy(name);
    try {
      return await fn();
    } catch (e) {
      toast((e as Error).message, 'bad');
      return undefined;
    } finally {
      lock.current = false;
      setBusy('');
    }
  }, [toast, hush]);
  return { busy, run };
}
