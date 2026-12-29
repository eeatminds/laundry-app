import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { BillView, Btn, C, Card, Chip, Chips, Empty, Field, Icon, Load, Notice, Radio, Row, Screen, Stepper, T, Toggle, api, money, perUnit, post, useAction, useApi, useSession, useToast } from '@laundry/shared';
import { useApp } from '../state';

const PREFS = [['separateWhites', 'Wash whites separately'], ['softener', 'Fabric softener'], ['starch', 'Starch on cottons'], ['hang', 'Return on hangers'], ['noFragrance', 'No fragrance']] as const;

export default function Checkout() {
  const { cart, setItem, setCart, addresses, place } = useApp();
  const { me, config, refreshMe } = useSession();
  const { busy, run } = useAction();
  const toast = useToast();
  const [addressId, setAddressId] = useState<number | null>(place?.addressId || null);
  const [express, setExpress] = useState(false);
  const [pickupDay, setPickupDay] = useState(0);
  const [pickup, setPickup] = useState<number | null>(null); // 0 = as soon as possible, null = not chosen
  const [returnDay, setReturnDay] = useState(0);
  const [back, setBack] = useState(0); // 0 = as soon as it is ready
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [typed, setTyped] = useState('');
  const [tip, setTip] = useState(0);
  const [pay, setPay] = useState<'cash' | 'online' | 'wallet'>('cash');
  const [quote, setQuote] = useState<any>(null);
  const [error, setError] = useState('');
  const shop = useApi(cart ? `/shops/${cart.shopId}` : null, { poll: 120000 });
  const slots = useApi(cart ? `/shops/${cart.shopId}/slots?express=${express ? 1 : 0}${pickup ? `&pickup=${pickup}` : ''}` : null, { poll: 60000 });

  // A new address made from this page becomes the chosen one.
  useEffect(() => { if (!addressId && addresses?.length) setAddressId(addresses[0].id); }, [addresses, addressId]);
  useEffect(() => {
    if (pickup === null && slots.data) setPickup(slots.data.asap ? 0 : slots.data.pickup[0]?.slots[0]?.start ?? null);
    if (pickup === 0 && slots.data && !slots.data.asap) setPickup(slots.data.pickup[0]?.slots[0]?.start ?? null);
  }, [slots.data, pickup]);
  // A changed pickup or speed moves the possible return times, so an old choice may no longer exist.
  useEffect(() => { setBack(0); setReturnDay(0); }, [pickup, express]);

  const body = useMemo(() => cart && {
    shopId: cart.shopId, items: Object.entries(cart.items).map(([id, i]) => ({ serviceId: Number(id), qty: i.qty })), express, coupon, tip, addressId,
  }, [cart, express, coupon, tip, addressId]);
  useEffect(() => {
    if (!body) return;
    let alive = true;
    const t = setTimeout(() => api('/quote', 'POST', body).then((q) => { if (alive) { setQuote(q); setError(''); } }, (e) => { if (alive) { setQuote(null); setError(e.message); } }), 200);
    return () => { alive = false; clearTimeout(t); };
  }, [body]);

  if (!cart) return <Screen title="Book a pickup" back><Empty icon="bag" title="Your basket is empty" action="Find a shop" onAction={() => router.dismissTo('/')} /></Screen>;
  const total = quote?.bill.total ?? 0;
  const lowWallet = pay === 'wallet' && me.wallet < total;
  const book = () => run(async () => {
    const o = await post('/orders', { ...body, pickupStart: pickup || 0, deliverStart: back || undefined, payMethod: pay, prefs, note });
    setCart(null);
    refreshMe().catch(() => {});
    router.dismissTo('/');
    router.push(`/order/${o.id}`);
    toast('Booked. The shop will confirm soon.');
  });
  const ready = Boolean(quote) && !quote.short && addressId && pickup !== null && !quote.couponError;

  return (
    <Screen title="Book a pickup" back={`/shop/${cart.shopId}`} footer={(
      <>
        {quote?.short ? <T v="small" color={C.rose} style={{ marginBottom: 8 }}>Add {money(quote.short)} more to reach this shop's minimum order.</T> : null}
        <Row between>
          <View><T v="head">{quote ? money(total) : '…'}</T><T v="small">Estimated total</T></View>
          <Btn title="Place order" onPress={book} loading={Boolean(busy)} disabled={!ready} style={{ flex: 1, maxWidth: 220 }} />
        </Row>
      </>
    )}>
      {error ? <Notice tone="red" text={error} /> : null}
      <Card>
        <T v="head" style={{ marginBottom: 4 }}>{cart.shopName}</T>
        {Object.entries(cart.items).map(([id, i]) => (
          <Row key={id} between style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}><T v="strong">{i.name}</T><T v="small">{perUnit(i.price, i.unit)}</T></View>
            <Stepper value={i.qty} unit={i.unit === 'kg' ? 'kg' : ''} step={i.unit === 'kg' ? 0.5 : 1} onChange={(v) => setItem({ id: cart.shopId, name: cart.shopName }, { id: Number(id), ...i }, v)} />
          </Row>
        ))}
        <Btn title="Add more items" icon="plus" kind="ghost" small onPress={() => router.dismissTo(`/shop/${cart.shopId}`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      </Card>

      <Card>
        <T v="head" style={{ marginBottom: 10 }}>Pickup address</T>
        {addresses?.map((a) => <Radio key={a.id} on={a.id === addressId} title={a.label} note={`${a.house}, ${a.area}`} onPress={() => setAddressId(a.id)} />)}
        <Btn title="Add an address" icon="plus" kind={addresses?.length ? 'ghost' : 'soft'} small onPress={() => { setAddressId(null); router.push('/address-edit'); }} style={{ alignSelf: 'flex-start' }} />
      </Card>

      {shop.data?.express ? (
        <Card><Toggle label={`Express: ready in ${shop.data.expressHours} hours`} hint={`Adds ${shop.data.expressPct}% to the laundry charge`} on={express} onChange={setExpress} /></Card>
      ) : null}

      <Card>
        <T v="head" style={{ marginBottom: 10 }}>Pickup time</T>
        <Load of={slots}>{(sl) => (
          <View style={{ gap: 12 }}>
            {sl.asap ? <Radio on={pickup === 0} title="As soon as possible" note={sl.asap.label} onPress={() => setPickup(0)} /> : <T v="small">The shop is closed now. Choose a time:</T>}
            <Chips>{sl.pickup.map((d: any, i: number) => <Chip key={d.day} title={d.day} on={i === pickupDay} onPress={() => setPickupDay(i)} />)}</Chips>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{(sl.pickup[pickupDay] || sl.pickup[0])?.slots.map((x: any) => <Chip key={x.start} title={x.label} on={pickup === x.start} onPress={() => setPickup(x.start)} />)}</Row>
          </View>
        )}</Load>
      </Card>
      <Card>
        <T v="head" style={{ marginBottom: 10 }}>Return time</T>
        <Load of={slots}>{(sl) => (
          <View style={{ gap: 12 }}>
            <Radio on={back === 0} title="As soon as it is ready" note={`By ${sl.readyLabel}`} onPress={() => setBack(0)} />
            <Chips>{sl.deliver.map((d: any, i: number) => <Chip key={d.day} title={d.day} on={i === returnDay} onPress={() => setReturnDay(i)} />)}</Chips>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{(sl.deliver[returnDay] || sl.deliver[0])?.slots.map((x: any) => <Chip key={x.start} title={x.label} on={back === x.start} onPress={() => setBack(x.start)} />)}</Row>
          </View>
        )}</Load>
      </Card>

      <Card>
        <T v="head" style={{ marginBottom: 10 }}>Washing instructions</T>
        <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 16 }}>{PREFS.map(([k, label]) => <Chip key={k} title={label} on={prefs[k]} onPress={() => setPrefs({ ...prefs, [k]: !prefs[k] })} />)}</Row>
        <Field label="Note for the shop (optional)" value={note} onChangeText={setNote} maxLength={300} multiline placeholder="Stain on the blue shirt collar" />
      </Card>

      <Card>
        <T v="head" style={{ marginBottom: 10 }}>Coupon</T>
        {coupon && !quote?.couponError ? (
          <Row between><Row style={{ flex: 1 }}><Icon name="check" color={C.leaf} weight={2.4} /><T v="strong" color={C.leaf} style={{ flex: 1 }}>{coupon} applied{quote?.bill.discount ? `, you save ${money(quote.bill.discount)}` : ''}</T></Row><Btn title="Remove" small kind="ghost" onPress={() => { setCoupon(''); setTyped(''); }} /></Row>
        ) : (
          <>
            <Field label="Coupon code" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} maxLength={20} error={coupon ? quote?.couponError : ''} right={<Btn title="Apply" small kind="ghost" onPress={() => setCoupon(typed.trim().toUpperCase())} disabled={!typed.trim()} />} />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{shop.data?.coupons.map((c: any) => <Chip key={c.id} title={c.code} onPress={() => { setTyped(c.code); setCoupon(c.code); }} />)}</Row>
            {coupon && quote?.couponError ? <Btn title="Continue without a coupon" small kind="ghost" onPress={() => { setCoupon(''); setTyped(''); }} style={{ alignSelf: 'flex-start' }} /> : null}
          </>
        )}
      </Card>

      <Card>
        <T v="head" style={{ marginBottom: 4 }}>Tip the drivers</T>
        <T v="small" style={{ marginBottom: 10 }}>All of it goes to them.</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>{[0, 1000, 2000, 3000, 5000].map((t) => <Chip key={t} title={t ? money(t) : 'No tip'} on={tip === t} onPress={() => setTip(t)} />)}</Row>
      </Card>

      <Card>
        <T v="head" style={{ marginBottom: 10 }}>How will you pay?</T>
        <Radio on={pay === 'cash'} title="Cash on delivery" note="Pay the driver when your clothes come back" onPress={() => setPay('cash')} />
        {config?.onlinePay ? <Radio on={pay === 'online'} title="UPI, card or net banking" note="Pay in the app after the shop has weighed your clothes" onPress={() => setPay('online')} /> : null}
        <Radio on={pay === 'wallet'} title={`Wallet (${money(me.wallet)})`} note="Taken after the shop has weighed your clothes" onPress={() => setPay('wallet')} />
        {lowWallet ? <Notice tone="amber" text={`Your wallet is ${money(total - me.wallet)} short. Add money before the shop weighs your clothes, or pay the driver.`} /> : null}
      </Card>

      {quote ? <Card><BillView bill={quote.bill} estimate /><T v="small" style={{ marginTop: 10 }}>The final bill comes after weighing. If it is much higher than this, the shop needs your OK before washing.</T></Card> : null}
    </Screen>
  );
}
