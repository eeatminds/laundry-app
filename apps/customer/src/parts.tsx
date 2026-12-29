// Pieces used on more than one customer screen.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  Art, Btn, C, Card, Chip, Cover, dealBig, dealSmall, del, DOOR_LABEL, F, get, hours, Icon, ItemPicture, LaundryTag, money, ORDER_STATUS, perUnit, plural, post, RatePill, RoundBtn, Row, StatusBadge, Stepper, T, Washline,
  useAction, useAsk,
} from '@laundry/shared';
import { Cart, cartTotal, useApp } from './state';
import { progress } from './track';

const live = (s: any) => s.open && s.accepting;
const about = (s: any) => [s.kind === 'hotel' ? 'Hotel laundry' : 'Laundry', s.km != null ? `${s.km} km` : ''].filter(Boolean).join(' · ');

/** Adding to the basket, with the question when the basket belongs to another shop. */
export function useBasket() {
  const { cart, setItem } = useApp();
  const ask = useAsk();
  const change = async (shop: { id: number; name: string }, item: any, qty: number) => {
    if (cart && cart.shopId !== shop.id && !(await ask({ title: 'Start a new basket?', body: `Your basket has items from ${cart.shopName}. One order can only go to one shop.`, yes: 'Start new' }))) return;
    setItem(shop, item, qty);
  };
  return { change, count: (shopId: number, itemId: number) => (cart?.shopId === shopId ? cart.items[itemId]?.qty || 0 : 0) };
}
/** Add button that turns into a stepper. Weight starts at 3 kg, about a week of clothes for one person. */
export function AddBtn({ shop, item, round }: { shop: { id: number; name: string }; item: any; round?: boolean }) {
  const { change, count } = useBasket();
  const n = count(shop.id, item.id);
  const kg = item.unit === 'kg';
  if (n) return <Stepper value={n} unit={kg ? 'kg' : ''} step={kg ? 0.5 : 1} onChange={(v) => change(shop, item, v)} />;
  const add = () => change(shop, item, kg ? 3 : 1);
  return round ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`Add ${item.name}`} hitSlop={8} onPress={add} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 13, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#C6CEF3', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Icon name="plus" size={21} color={C.neel} weight={2.8} />
    </Pressable>
  ) : (
    <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={add} style={({ pressed }) => ({ minWidth: 92, minHeight: 42, borderRadius: 13, backgroundColor: pressed ? C.neelSoft : '#fff', borderWidth: 1.5, borderColor: '#C6CEF3', alignItems: 'center', justifyContent: 'center' })}>
      <T v="strong" color={C.neel} style={{ fontFamily: F.bold, fontSize: 16.5 }}>Add</T>
    </Pressable>
  );
}

/** Puts an old order back in the basket at today's prices and opens the booking page. */
export function useAgain() {
  const { setCart } = useApp();
  const { busy, run } = useAction();
  const again = (orderId: number) => run(async () => {
    const o = await get(`/orders/${orderId}`);
    const s = await get(`/shops/${o.shop.id}`);
    const items: Cart['items'] = {};
    for (const i of o.items) {
      const now = s.services.find((x: any) => x.id === i.serviceId);
      if (now && (i.estQty || i.qty)) items[now.id] = { name: now.name, unit: now.unit, price: now.price, qty: i.estQty || i.qty, category: now.category, photo: now.photo };
    }
    if (!Object.keys(items).length) throw new Error('These items are not sold any more. Open the shop to choose new ones.');
    setCart({ shopId: s.id, shopName: s.name, items });
    router.push('/checkout');
  }, String(orderId));
  return { again, busy };
}

function Heart({ s }: { s: any }) {
  const [on, setOn] = useState<boolean | null>(null);
  const { run } = useAction();
  const now = on ?? s.favourite;
  return (
    <RoundBtn icon="heart" color={C.rose} fill={now ? C.rose : 'none'} label={now ? 'Remove from favourites' : 'Add to favourites'} onPress={() => run(async () => {
      setOn(!now);
      try { await (now ? del(`/favourites/${s.id}`) : post(`/favourites/${s.id}`)); } catch (e) { setOn(now); throw e; }
    })} />
  );
}

/** A shop with its big picture. */
export function ShopCard({ s }: { s: any }) {
  const open = live(s);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={s.name} onPress={() => router.push(`/shop/${s.id}`)} style={({ pressed }) => ({ marginBottom: 20, opacity: pressed ? 0.9 : 1 })}>
      <View style={{ borderRadius: 22, overflow: 'hidden' }}>
        <Cover shop={s} height={176} />
        {!open ? <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(19,26,58,0.62)', alignItems: 'center', justifyContent: 'center' }}><T v="head" color="#fff">{s.accepting ? 'Closed now' : 'Not taking orders'}</T><T v="small" color="#D5DAEE">{s.accepting ? `Open ${s.hours}. Book for later.` : 'Try again later'}</T></View> : null}
        {open && s.deal ? (
          <View style={{ position: 'absolute', left: 0, bottom: 0, backgroundColor: C.ink, borderTopRightRadius: 20, paddingLeft: 16, paddingRight: 20, paddingTop: 9, paddingBottom: 10 }}>
            <T v="title" color={C.marigold} style={{ fontSize: 22, lineHeight: 25 }}>{dealBig(s.deal)}</T><T v="small" color="#fff" style={{ fontFamily: F.semi, fontSize: 13, lineHeight: 17 }}>{dealSmall(s.deal)}</T>
          </View>
        ) : null}
        {s.featured ? <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(19,26,58,0.72)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}><T v="small" color="#fff" style={{ fontFamily: F.semi, fontSize: 12.5 }}>Ad</T></View> : null}
        <View style={{ position: 'absolute', right: 12, top: 12 }}><Heart s={s} /></View>
      </View>
      <Row between style={{ marginTop: 11 }}><T v="head" lines={1} style={{ flex: 1, fontSize: 19.5, lineHeight: 25 }}>{s.name}</T><RatePill rating={s.rating} /></Row>
      <T v="small" style={{ fontSize: 14.5 }}>{about(s)} · Back in {hours(s.turnaroundHours)}</T>
      {s.from ? <T v="small" color={C.ink} style={{ fontFamily: F.semi, fontSize: 14.5 }}>From {perUnit(s.from.price, s.from.unit)}{s.express ? ` · Express in ${s.expressHours} hours` : ''}</T> : null}
    </Pressable>
  );
}
/** The same shop in one line, for search and favourites. */
export function ShopRow({ s }: { s: any }) {
  return (
    <Card onPress={() => router.push(`/shop/${s.id}`)} label={s.name} style={{ flexDirection: 'row', gap: 14, padding: 10, alignItems: 'center' }}>
      <View style={{ width: 88, height: 88, borderRadius: 15, overflow: 'hidden', opacity: live(s) ? 1 : 0.5 }}><Cover shop={s} height={88} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <T v="head" lines={1}>{s.name}</T>
        <Row gap={8}><RatePill rating={s.rating} /><T v="small" lines={1} style={{ flex: 1 }}>{about(s)}</T></Row>
        <T v="small">{!s.accepting ? 'Not taking orders' : !s.open ? `Closed. Open ${s.hours}` : `Back in ${hours(s.turnaroundHours)}`}</T>
        {s.deal ? <T v="small" color={C.leaf} style={{ fontFamily: F.bold }} lines={1}>{dealBig(s.deal)} {dealSmall(s.deal)}</T> : null}
      </View>
    </Card>
  );
}

/** One item with its picture, price and a plus. */
export function ItemCard({ x }: { x: any }) {
  return (
    <View style={{ width: 154 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${x.name} at ${x.shop.name}`} onPress={() => router.push(`/shop/${x.shop.id}`)}>
        <ItemPicture item={x} size={154} bg={TINTS[x.id % TINTS.length]} />
        <T v="strong" lines={1} style={{ marginTop: 9 }}>{x.name}</T>
        <T v="small" lines={1}>{x.shop.name}</T>
        <T v="strong" style={{ fontFamily: F.bold }}>{perUnit(x.price, x.unit)}</T>
      </Pressable>
      <View style={{ position: 'absolute', right: 8, top: 106 }}><AddBtn shop={x.shop} item={x} round /></View>
    </View>
  );
}
const TINTS = ['#E6EAFD', '#FFF1D2', '#DCF1EF', '#FBE4E8'];

export function OrderRow({ o }: { o: any }) {
  const { again, busy } = useAgain();
  const over = ['delivered', 'cancelled'].includes(o.status);
  return (
    <Card onPress={() => router.push(`/order/${o.id}`)} label={`Order ${o.code}`}>
      <Row gap={12}>
        <View style={{ width: 54, height: 54, borderRadius: 13, overflow: 'hidden' }}><Cover shop={o.shop} height={54} /></View>
        <View style={{ flex: 1 }}><T v="head" lines={1}>{o.shop.name}</T><T v="small" lines={1}>{o.itemSummary}</T></View>
        <StatusBadge status={o.status} />
      </Row>
      <Row between style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line }}>
        <View style={{ flex: 1 }}><T v="small">{o.status === 'delivered' ? `Delivered ${o.deliveredLabel}` : o.createdLabel}</T><Row gap={8}><T v="strong">{money(o.total)}</T><LaundryTag code={o.code} /></Row></View>
        {over ? <Btn title="Order again" small kind="soft" icon="repeat" loading={busy === String(o.id)} onPress={() => again(o.id)} /> : <Btn title="Track" small onPress={() => router.push(`/order/${o.id}`)} />}
      </Row>
      {o.status === 'delivered' && !o.rated ? <Row between style={{ marginTop: 12 }}><T v="small">How was it?</T><Row gap={4}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Rate ${n}`} hitSlop={5} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id, stars: n } })}><Icon name="star" size={25} color={C.marigold} /></Pressable>)}</Row></Row> : null}
    </Card>
  );
}

/** Offers pegged on the washing line. */
const CLOTH = [{ bg: '#FFFFFF', ink: C.ink, soft: C.mute, art: 'ticket' }, { bg: '#FFE3A3', ink: '#3A2500', soft: '#6B4600', art: 'rider' }, { bg: '#D9F3EC', ink: '#063B2B', soft: '#0F5F46', art: 'shirt' }, { bg: '#FFDDE2', ink: '#4E0F1D', soft: '#8F1C33', art: 'dress' }];
export function OfferLine({ offers, rope }: { offers: any[]; rope?: string }) {
  if (!offers.length) return null;
  return (
    <Washline width={206} color={rope}>
      {offers.map((c, i) => {
        const k = CLOTH[c.kind === 'delivery' ? 1 : [0, 2, 3][i % 3]];
        return (
          <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.shopName || 'At every shop'}`} onPress={() => (c.shopId ? router.push(`/shop/${c.shopId}`) : router.push('/offers'))} style={{ backgroundColor: k.bg, borderRadius: 14, padding: 14, paddingTop: 20, height: 132, justifyContent: 'space-between', overflow: 'hidden' }}>
            <View style={{ position: 'absolute', right: c.kind === 'delivery' ? -10 : -6, bottom: 22, opacity: 0.95 }}><Art name={k.art} size={64} /></View>
            <View><T v="title" color={k.ink} style={{ fontSize: 25, lineHeight: 28 }}>{dealBig(c)}</T><T v="small" color={k.soft} style={{ fontFamily: F.semi, fontSize: 13.5, maxWidth: 122 }}>{dealSmall(c)}</T></View>
            <T v="small" color={k.ink} lines={1} style={{ fontFamily: F.bold, fontSize: 13.5 }}>{c.shopName || 'All shops'}</T>
          </Pressable>
        );
      })}
    </Washline>
  );
}

/** What the driver should know at the door. */
export const DoorChips = ({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) => (
  <Row gap={8} style={{ flexWrap: 'wrap' }}>{Object.entries(DOOR_LABEL).map(([k, l]) => <Chip key={k} title={l} on={value.includes(k)} onPress={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])} />)}</Row>
);

/** Floats above the tabs: the running order and the basket. */
export function Dock({ active = [] }: { active?: any[] }) {
  const { cart } = useApp();
  const o = active[0];
  if (!o && !cart) return null;
  const n = cart ? Object.keys(cart.items).length : 0;
  return (
    <View style={{ gap: 8 }}>
      {o ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Follow order ${o.code}`} onPress={() => router.push(active.length > 1 ? '/orders' : `/order/${o.id}`)} style={[dock, { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#D3DAF5' }]}>
          <Art name={['processing', 'at_shop', 'awaiting_approval'].includes(o.status) ? 'washer' : ['picked_up', 'out_for_delivery'].includes(o.status) ? 'rider' : 'bag'} size={42} />
          <View style={{ flex: 1 }}>
            <T v="strong" lines={1}>{ORDER_STATUS[o.status].label}</T>
            <T v="small" lines={1} style={{ fontSize: 13.5 }}>{active.length > 1 ? `${o.shop.name} and ${active.length - 1} more` : o.shop.name}</T>
            <Row gap={4} style={{ marginTop: 5 }}>{[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= progress(o.status, o.stage) ? C.leaf : C.line }} />)}</Row>
          </View>
          <T v="strong" color={C.neel} style={{ fontFamily: F.bold }}>Track</T>
        </Pressable>
      ) : null}
      {cart ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Book pickup" onPress={() => router.push('/checkout')} style={[dock, { backgroundColor: C.ink }]}>
          <Row gap={0}>{Object.values(cart.items).slice(0, 3).map((i, k) => <View key={k} style={{ marginLeft: k ? -16 : 0, borderWidth: 2, borderColor: C.ink, borderRadius: 13 }}><ItemPicture item={i} size={40} /></View>)}</Row>
          <View style={{ flex: 1 }}><T v="strong" color="#fff" lines={1}>{cart.shopName}</T><T v="small" color="#C6CCE4" style={{ fontSize: 13.5 }}>{plural(n, 'item')} · {money(cartTotal(cart))}</T></View>
          <View style={{ backgroundColor: C.marigold, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 9 }}><T v="strong" style={{ fontFamily: F.bold, fontSize: 15 }}>Book pickup</T></View>
        </Pressable>
      ) : null}
    </View>
  );
}
const dock = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, boxShadow: '0 6px 20px rgba(19,26,58,0.22)' };
