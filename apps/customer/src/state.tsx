// Things several screens share: basket, chosen address, and whether the person is using the app
// as a customer or as a shop.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, useApi, useSession } from '@laundry/shared';

export type Mode = 'customer' | 'partner';
export type Cart = { shopId: number; shopName: string; items: Record<number, { name: string; unit: string; price: number; qty: number; category?: string; photo?: string }> };
type Place = { lat: number; lng: number; label: string; line: string; addressId?: number };

type State = {
  mode: Mode | null; modeReady: boolean; setMode: (m: Mode) => void;
  cart: Cart | null; setItem: (shop: { id: number; name: string }, item: { id: number; name: string; unit: string; price: number; category?: string; photo?: string }, qty: number) => void; setCart: (c: Cart | null) => void;
  addresses: any[] | null; setAddresses: (a: any[]) => void; place: Place | null; choose: (p: Place) => void;
  shops: any[] | null; shop: any; pickShop: (id: number) => void; reloadShops: () => Promise<void>;
};
const Ctx = createContext<State>(null as any);
export const useApp = () => useContext(Ctx);

export function AppState({ children }: { children: ReactNode }) {
  const { me, tick } = useSession();
  const [mode, putMode] = useState<Mode | null>(null);
  const [modeReady, setModeReady] = useState(false);
  const [cart, putCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<any[] | null>(null);
  const [chosen, choose] = useState<Place | null>(null);
  const [shops, setShops] = useState<any[] | null>(null);
  const [shopId, pickShop] = useState<number | null>(null);
  const userId = me?.id;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      const [m, c] = await Promise.all([AsyncStorage.getItem(`mode.${userId}`), AsyncStorage.getItem(`cart.${userId}`)]);
      if (!alive) return;
      putMode(m as Mode | null);
      putCart(c ? JSON.parse(c) : null);
      setModeReady(true);
      get('/addresses').then((a) => alive && setAddresses(a)).catch(() => alive && setAddresses([]));
    })();
    return () => { alive = false; };
  }, [userId]);

  const setMode = useCallback((m: Mode) => { putMode(m); AsyncStorage.setItem(`mode.${userId}`, m); }, [userId]);
  const saveCart = useCallback((c: Cart | null) => {
    putCart(c);
    if (c) AsyncStorage.setItem(`cart.${userId}`, JSON.stringify(c));
    else AsyncStorage.removeItem(`cart.${userId}`);
  }, [userId]);
  const setItem: State['setItem'] = useCallback((shop, item, qty) => {
    const same = cart?.shopId === shop.id ? cart : { shopId: shop.id, shopName: shop.name, items: {} };
    const items = { ...same.items };
    if (qty > 0) items[item.id] = { name: item.name, unit: item.unit, price: item.price, qty, category: item.category, photo: item.photo };
    else delete items[item.id];
    saveCart(Object.keys(items).length ? { ...same, items } : null);
  }, [cart, saveCart]);

  const reloadShops = useCallback(async () => setShops(await get('/partner')), []);
  useEffect(() => { if (mode === 'partner') reloadShops().catch(() => {}); }, [mode, tick, reloadShops]);

  const place = useMemo<Place | null>(() => {
    // A deleted address must not stay chosen.
    if (chosen && (!chosen.addressId || addresses?.some((a) => a.id === chosen.addressId))) return chosen;
    const a = addresses?.[0];
    return a ? { lat: a.lat, lng: a.lng, label: a.label, line: `${a.house}, ${a.area}`, addressId: a.id } : null;
  }, [chosen, addresses]);
  const shop = shops?.find((s) => s.id === shopId) || shops?.[0] || null;

  const value = { mode, modeReady, setMode, cart, setItem, setCart: saveCart, addresses, setAddresses, place, choose, shops, shop, pickShop, reloadShops };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const cartTotal = (c: Cart | null) => (c ? Object.values(c.items).reduce((s, i) => s + Math.round(i.price * i.qty), 0) : 0);
export const useCategories = () => useSession().config?.categories || [];
export { useApi };
