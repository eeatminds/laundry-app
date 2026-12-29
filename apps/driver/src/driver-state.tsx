// The driver's home data (status, offer, running trips, targets) shared by every screen.

import { usePathname } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { get, useSession } from '@laundry/shared';
import { startTracking, stopTracking } from './tracking';

const Ctx = createContext<{ home: any; error: string; reload: () => Promise<void> }>(null as any);
export const useDriver = () => useContext(Ctx);

export function DriverState({ children }: { children: ReactNode }) {
  const { tick } = useSession();
  const path = usePathname();
  const [home, setHome] = useState<any>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try { setHome(await get('/driver/home')); setError(''); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { reload(); }, [reload, tick, path]);
  useEffect(() => {
    const t = setInterval(() => { if (AppState.currentState !== 'background') reload(); }, 8000);
    return () => clearInterval(t);
  }, [reload]);

  const online = home?.driver.online;
  useEffect(() => {
    if (online === undefined) return;
    (online ? startTracking() : stopTracking()).catch((e) => console.warn('Location sharing:', e.message));
  }, [online]);
  return <Ctx.Provider value={{ home, error, reload }}>{children}</Ctx.Provider>;
}
