// One page to book. Everything is filled in already: address, first pickup, last way of paying.
// Each line can be changed in a sheet, so most orders need one tap: Place order.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  Art, BillView, Btn, C, Card, Chip, Chips, dealBig, dealSmall, DOOR_LABEL, Empty, F, Field, Icon, ItemPicture, Load, Notice, Radio, Row, Screen, Sheet, Stepper, T, Toggle, api, money, perUnit, post,
  useAction, useApi, useSession, useToast,
} from '@laundry/shared';
import { DoorChips } from '../parts';
import { useApp } from '../state';

const PREFS = [['separateWhites', 'Wash whites separately'], ['softener', 'Fabric softener'], ['starch', 'Starch on cottons'], ['hang', 'Return on hangers'], ['noFragrance', 'No fragrance']] as const;
type Pay = 'cash' | 'online' | 'wallet';
const PAY: Record<Pay, { title: string; note: string; icon: string }> = {
  cash: { title: 'Cash on delivery', note: 'Pay the driver when your clothes come back', icon: 'bag' },
  online: { title: 'UPI, card or net banking', note: 'Pay in the app after the shop has weighed your clothes', icon: 'card' },
  wallet: { title: 'Wallet', note: 'Taken after the shop has weighed your clothes', icon: 'wallet' },
};
type SheetName = '' | 'address' | 'pickup' | 'return' | 'notes' | 'coupon' | 'pay';

export default function Checkout() {
  const { cart, setItem, setCart, addresses, place } = useApp();
  const { me, config, refreshMe } = useSession();
  const { busy, run } = useAction();
  const toast = useToast();
  const [sheet, setSheet] = useState<SheetName>('');
  const [addressId, setAddressId] = useState<number | null>(place?.addressId || null);
  const [express, setExpress] = useState(false);
  const [pickupDay, setPickupDay] = useState(0);
  const [pickup, setPickup] = useState<number | null>(null); // 0 = as soon as possible, null = not chosen
  const [returnDay, setReturnDay] = useState(0);
  const [back, setBack] = useState(0); // 0 = as soon as it is ready
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [door, setDoor] = useState<string[]>([]);
  const [coupon, setCoupon] = useState('');
  const [typed, setTyped] = useState('');
  const [tip, setTip] = useState(0);
  const [repeat, setRepeat] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [pay, setPay] = useState<Pay>('cash');
  const [quote, setQuote] = useState<any>(null);
  const [error, setError] = useState('');
  const shop = useApi(cart ? `/shops/${cart.shopId}` : null, { poll: 120000 });
  const slots = useApi(cart ? `/shops/${cart.shopId}/slots?express=${express ? 1 : 0}${pickup ? `&pickup=${pickup}` : ''}` : null, { poll: 60000 });
  const payKey = `pay.${me?.id}`;

  // The way of paying used last time.
  useEffect(() => { AsyncStorage.getItem(payKey).then((v) => { if (v === 'cash' || v === 'wallet' || (v === 'online' && config?.onlinePay)) setPay(v); }); }, [payKey, config?.onlinePay]);
  // A new address made from this page becomes the chosen one.
  useEffect(() => { if (addresses?.length && !addresses.some((a) => a.id === addressId)) setAddressId(place?.addressId || addresses[0].id); }, [addresses, addressId, place]);
  useEffect(() => {
    if (slots.data && (pickup === null || (pickup === 0 && !slots.data.asap))) setPickup(slots.data.asap ? 0 : slots.data.pickup[0]?.slots[0]?.start ?? null);
  }, [slots.data, pickup]);
  // A changed pickup or speed moves the possible return times, so an old choice may no longer exist.
  useEffect(() => { setBack(0); setReturnDay(0); }, [pickup, express]);

  const body = useMemo(() => cart && {
    shopId: cart.shopId, items: Object.entries(cart.items).map(([id, i]) => ({ serviceId: Number(id), qty: i.qty })), express, coupon, tip, addressId,
  }, [cart, express, coupon, tip, addressId]);
  useEffect(() => {
    if (!body) return;
    let alive = true;
    const t = setTimeout(() => api('/quote', 'POST', body).then((q) => { if (alive) { setQuote(q); setError(''); } }, (e) => { if (alive) { setQuote(null); setError(e.message); } }), 150);
    return () => { alive = false; clearTimeout(t); };
  }, [body]);

  if (!cart) return <Screen title="Book a pickup" back><Empty icon="bag" art="bag" title="Your basket is empty" action="Find a shop" onAction={() => router.dismissTo('/')} /></Screen>;
  const total = quote?.bill.total ?? 0;
  const lowWallet = pay === 'wallet' && me.wallet < total;
  const address = addresses?.find((a) => a.id === addressId);
  const slotName = (days: any[] | undefined, start: number) => { for (const d of days || []) { const x = d.slots.find((y: any) => y.start === start); if (x) return `${d.day}, ${x.label}`; } return ''; };
  const best = quote?.offers.find((c: any) => c.saves > 0 && !c.more);
  const almost = quote?.offers.find((c: any) => c.more > 0);
  const applyCode = (code: string) => { setTyped(code); setCoupon(code); };
  const notes = [...PREFS.filter(([k]) => prefs[k]).map(([, l]) => l), note.trim() && `“${note.trim()}”`, ...door.map((d) => DOOR_LABEL[d])].filter(Boolean).join(', ');
  const saved = quote?.bill.discount || 0;

  const book = () => run(async () => {
    const o = await post('/orders', { ...body, pickupStart: pickup || 0, deliverStart: back || undefined, payMethod: pay, prefs, note, door, hidden, repeat: repeat || undefined });
    AsyncStorage.setItem(payKey, pay);
    setCart(null);
    refreshMe().catch(() => {});
    router.dismissTo('/');
    router.push(`/order/${o.id}`);
    toast(repeat ? 'Booked. The next ones are booked by themselves.' : 'Booked. The shop will confirm soon.');
  });
  const ready = Boolean(quote) && !quote.short && address && pickup !== null && !quote.couponError;

  return (
    <Screen title="Book a pickup" back={`/shop/${cart.shopId}`} footer={(
      <>
        {quote?.short ? <T v="small" color={C.rose} style={{ marginBottom: 8 }}>Add {money(quote.short)} more to reach this shop's minimum order.</T> : null}
        {!addresses?.length && addresses ? <Btn title="Add your address" icon="pin" onPress={() => router.push('/address-edit')} /> : (
          <Row gap={12}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Pay with ${PAY[pay].title}. Change`} onPress={() => setSheet('pay')} style={{ flex: 1 }}>
              <Row gap={5}><T v="small" style={{ fontSize: 13 }}>Pay with</T><Icon name="down" size={11} color={C.mute} weight={3} /></Row>
              <T v="strong" lines={1} style={{ fontSize: 15 }}>{{ cash: 'Cash', online: 'UPI or card', wallet: 'Wallet' }[pay]}</T>
            </Pressable>
            <Btn title={quote ? `Place order · ${money(total)}` : 'Place order'} onPress={book} loading={Boolean(busy)} disabled={!ready} style={{ flex: 1.75 }} />
          </Row>
        )}
      </>
    )}>
      {error ? <Notice tone="red" text={error} /> : null}
      {saved ? <Row gap={8} style={{ backgroundColor: C.leafSoft, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 14, marginBottom: 12 }}><Art name="coin" size={24} /><T v="strong" color="#0A5A3F">You save {money(saved)} on this order</T></Row> : null}

      <Card>
        <T v="head" style={{ marginBottom: 6 }}>{cart.shopName}</T>
        {Object.entries(cart.items).map(([id, i]) => (
          <Row key={id} gap={12} style={{ paddingVertical: 9 }}>
            <ItemPicture item={i} size={52} />
            <View style={{ flex: 1 }}><T v="strong">{i.name}</T><T v="small">{perUnit(i.price, i.unit)}</T></View>
            <Stepper value={i.qty} unit={i.unit === 'kg' ? 'kg' : ''} step={i.unit === 'kg' ? 0.5 : 1} onChange={(v) => setItem({ id: cart.shopId, name: cart.shopName }, { id: Number(id), ...i }, v)} />
          </Row>
        ))}
        <Row between style={{ marginTop: 6 }}>
          <Btn title="Add more items" icon="plus" kind="soft" small onPress={() => router.dismissTo(`/shop/${cart.shopId}`)} />
          <Btn title={notes ? 'Change notes' : 'Add a note'} icon="edit" kind="soft" small onPress={() => setSheet('notes')} />
        </Row>
        {notes ? <T v="small" style={{ marginTop: 10 }}>{notes}</T> : null}
      </Card>

      <Card style={{ paddingVertical: 6 }}>
        <Line icon="pin" title={address ? `Pickup from ${address.label}` : 'Pickup address'} note={address ? `${address.house}, ${address.area}` : 'Not chosen yet'} onPress={() => setSheet('address')} label="Change pickup address" />
        <Line icon="clock" title={pickup === 0 ? 'Pickup as soon as possible' : pickup ? `Pickup ${slotName(slots.data?.pickup, pickup)}` : 'Pickup time'} note={pickup === 0 ? slots.data?.asap?.label : 'Chosen time'} onPress={() => setSheet('pickup')} label="Change pickup time" />
        <Line icon="bike" title={back ? `Back ${slotName(slots.data?.deliver, back)}` : `Back by ${slots.data?.readyLabel || '…'}`} note={back ? 'Chosen time' : 'As soon as it is ready'} onPress={() => setSheet('return')} label="Change return time" last={!shop.data?.express} />
        {shop.data?.express ? <View style={{ paddingVertical: 8 }}><Toggle label={`Express: ready in ${shop.data.expressHours} hours`} hint={`Adds ${shop.data.expressPct}% to the laundry charge`} on={express} onChange={setExpress} /></View> : null}
      </Card>

      <Card>
        {coupon && !quote?.couponError ? (
          <Row between><Row style={{ flex: 1 }}><Icon name="check" color={C.leaf} weight={2.6} /><T v="strong" color="#0A5A3F" style={{ flex: 1 }}>{coupon} applied{saved ? `, you save ${money(saved)}` : ''}</T></Row><Btn title="Remove" small kind="ghost" onPress={() => { setCoupon(''); setTyped(''); }} /></Row>
        ) : best ? (
          <Row between gap={12}><Art name="ticket" size={42} /><View style={{ flex: 1 }}><T v="strong">Save {money(best.saves)} with {best.code}</T><T v="small">{dealBig(best)} {dealSmall(best)}</T></View><Btn title="Apply" small onPress={() => applyCode(best.code)} /></Row>
        ) : almost ? (
          <Row gap={12}><Art name="ticket" size={42} /><T v="strong" style={{ flex: 1 }}>Add {money(almost.more)} more for {dealBig(almost)}</T></Row>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="All coupons" onPress={() => setSheet('coupon')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: best || almost || coupon ? 10 : 0, paddingTop: best || almost || coupon ? 12 : 0, borderTopWidth: best || almost || coupon ? 1 : 0, borderTopColor: C.line }}>
          <T v="strong" color={C.neel}>All coupons{quote?.offers.length ? ` (${quote.offers.length})` : ''}</T><Icon name="next" size={16} color={C.neel} weight={2.4} />
        </Pressable>
        {coupon && quote?.couponError ? <T v="small" color={C.rose} style={{ marginTop: 8 }}>{quote.couponError}</T> : null}
      </Card>

      <Card>
        <Row gap={12} style={{ marginBottom: 12 }}><Art name="calendar" size={42} /><View style={{ flex: 1 }}><T v="head">Make it a habit?</T><T v="small">We book the same pickup again. You can skip or stop it any time.</T></View></Row>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>{[[0, 'Just once'], [7, 'Every week'], [14, 'Every 2 weeks']].map(([n, l]) => <Chip key={n} title={String(l)} on={repeat === n} onPress={() => setRepeat(Number(n))} />)}</Row>
      </Card>

      <Card>
        <T v="head">Tip the drivers</T>
        <T v="small" style={{ marginBottom: 10 }}>All of it goes to them.</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>{[0, 1000, 2000, 3000, 5000].map((t) => <Chip key={t} title={t ? money(t) : 'No tip'} on={tip === t} onPress={() => setTip(t)} />)}</Row>
      </Card>

      {lowWallet ? <Notice tone="amber" text={`Your wallet is ${money(total - me.wallet)} short. Add money before the shop weighs your clothes, or pay the driver.`} /> : null}
      {quote ? <Card><BillView bill={quote.bill} estimate /><T v="small" style={{ marginTop: 10 }}>The final bill comes after weighing. If it is much higher than this, the shop needs your OK before washing.</T></Card> : null}
      <Card style={{ paddingVertical: 8 }}><Toggle label="Keep this order private" hint="It leaves your order list 3 hours after delivery" on={hidden} onChange={setHidden} /></Card>

      <Sheet open={sheet === 'address'} onClose={() => setSheet('')} title="Pickup address">
        {addresses?.map((a) => <Radio key={a.id} on={a.id === addressId} title={a.label} note={`${a.house}, ${a.area}`} onPress={() => { setAddressId(a.id); setSheet(''); }} />)}
        <Btn title="Add an address" icon="plus" kind="soft" onPress={() => { setSheet(''); setAddressId(null); router.push('/address-edit'); }} />
      </Sheet>
      <Sheet open={sheet === 'pickup'} onClose={() => setSheet('')} title="When should we collect?">
        <Load of={slots}>{(sl) => (
          <View style={{ gap: 14 }}>
            {sl.asap ? <Radio on={pickup === 0} title="As soon as possible" note={sl.asap.label} onPress={() => { setPickup(0); setSheet(''); }} /> : <T v="small">The shop is closed now. Choose a time:</T>}
            <Chips>{sl.pickup.map((d: any, i: number) => <Chip key={d.day} title={d.day} on={i === pickupDay} onPress={() => setPickupDay(i)} />)}</Chips>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{(sl.pickup[pickupDay] || sl.pickup[0])?.slots.map((x: any) => <Chip key={x.start} title={x.label} on={pickup === x.start} onPress={() => { setPickup(x.start); setSheet(''); }} />)}</Row>
          </View>
        )}</Load>
      </Sheet>
      <Sheet open={sheet === 'return'} onClose={() => setSheet('')} title="When should it come back?">
        <Load of={slots}>{(sl) => (
          <View style={{ gap: 14 }}>
            <Radio on={back === 0} title="As soon as it is ready" note={`By ${sl.readyLabel}`} onPress={() => { setBack(0); setSheet(''); }} />
            <Chips>{sl.deliver.map((d: any, i: number) => <Chip key={d.day} title={d.day} on={i === returnDay} onPress={() => setReturnDay(i)} />)}</Chips>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{(sl.deliver[returnDay] || sl.deliver[0])?.slots.map((x: any) => <Chip key={x.start} title={x.label} on={back === x.start} onPress={() => { setBack(x.start); setSheet(''); }} />)}</Row>
          </View>
        )}</Load>
      </Sheet>
      <Sheet open={sheet === 'notes'} onClose={() => setSheet('')} title="Notes">
        <T v="head" style={{ marginBottom: 10 }}>For the shop</T>
        <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 16 }}>{PREFS.map(([k, label]) => <Chip key={k} title={label} on={prefs[k]} onPress={() => setPrefs({ ...prefs, [k]: !prefs[k] })} />)}</Row>
        <Field label="Anything else (optional)" value={note} onChangeText={setNote} maxLength={300} multiline placeholder="Stain on the blue shirt collar" />
        <T v="head" style={{ marginBottom: 10 }}>For the driver</T>
        <DoorChips value={door} onChange={setDoor} />
        <Btn title="Done" onPress={() => setSheet('')} style={{ marginTop: 20 }} />
      </Sheet>
      <Sheet open={sheet === 'coupon'} onClose={() => setSheet('')} title="Coupons">
        <Field label="Coupon code" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} maxLength={20} right={<Btn title="Apply" small kind="ghost" onPress={() => { setCoupon(typed.trim().toUpperCase()); setSheet(''); }} disabled={!typed.trim()} />} />
        {quote?.offers.map((c: any) => (
          <View key={c.id} style={{ borderRadius: 18, borderWidth: 1.5, borderColor: coupon === c.code ? C.leaf : C.line, padding: 14, marginBottom: 12, opacity: c.more ? 0.75 : 1 }}>
            <Row gap={12}>
              <Art name={c.kind === 'delivery' ? 'rider' : 'ticket'} size={46} width={50} />
              <View style={{ flex: 1 }}><T v="head">{dealBig(c)}</T><T v="small">{c.code} · {dealSmall(c)}</T><T v="small" color={c.more ? C.marigoldInk : '#0A5A3F'} style={{ fontFamily: F.semi }}>{c.more ? `Add ${money(c.more)} more to use this` : c.saves ? `Saves ${money(c.saves)} now` : 'Your delivery is already free'}</T></View>
              <Btn title={coupon === c.code ? 'Applied' : 'Use'} small kind={coupon === c.code ? 'ghost' : 'soft'} disabled={c.more > 0} onPress={() => { applyCode(c.code); setSheet(''); }} />
            </Row>
          </View>
        ))}
        {quote && !quote.offers.length ? <T v="small" center style={{ paddingVertical: 16 }}>No coupons for this order right now.</T> : null}
      </Sheet>
      <Sheet open={sheet === 'pay'} onClose={() => setSheet('')} title="How will you pay?">
        {(Object.keys(PAY) as Pay[]).filter((k) => k !== 'online' || config?.onlinePay).map((k) => (
          <Radio key={k} on={pay === k} title={k === 'wallet' ? `Wallet (${money(me.wallet)})` : PAY[k].title} note={PAY[k].note} right={<Icon name={PAY[k].icon} color={C.neel} size={24} />} onPress={() => { setPay(k); setSheet(''); }} />
        ))}
      </Sheet>
    </Screen>
  );
}
const Line = ({ icon, title, note, onPress, label, last }: { icon: string; title: string; note?: ReactNode; onPress: () => void; label: string; last?: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 64, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.neelSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={C.neel} weight={2} /></View>
    <View style={{ flex: 1 }}><T v="strong" lines={2}>{title}</T>{note ? <T v="small" lines={1}>{note}</T> : null}</View>
    <T v="small" color={C.neel} style={{ fontFamily: F.bold }}>Change</T>
  </Pressable>
);
