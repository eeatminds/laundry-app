import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Btn, C, Card, F, Icon, LaundryTag, Load, Notice, Rating, Row, Screen, Segments, Stars, Stepper, T, del, goBack, hours, money, perUnit, plural, post, useAction, useApi, useAsk } from '@laundry/shared';
import { ShopPicture } from '../../parts';
import { cartTotal, useApp, useCategories } from '../../state';

export default function Shop() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const { place, cart, setItem } = useApp();
  const categories = useCategories();
  const ask = useAsk();
  const { run } = useAction();
  const shop = useApi(`/shops/${id}${place ? `?lat=${place.lat}&lng=${place.lng}` : ''}`, { poll: 120000 });
  const [tab, setTab] = useState('prices');
  const s = shop.data;
  const mine = cart && s && cart.shopId === s.id ? cart : null;

  const change = async (item: any, qty: number) => {
    if (cart && cart.shopId !== s.id && !(await ask({ title: 'Start a new basket?', body: `Your basket has items from ${cart.shopName}. One order can only go to one shop.`, yes: 'Start new' }))) return;
    setItem(s, item, qty);
  };
  const heart = () => run(async () => {
    shop.setData({ ...s, favourite: !s.favourite });
    await (s.favourite ? del(`/favourites/${s.id}`) : post(`/favourites/${s.id}`));
  });
  const total = cartTotal(mine);
  const count = mine ? Object.keys(mine.items).length : 0;

  return (
    <Screen pad={false} onRefresh={shop.reload} footer={mine ? (
      <Row between>
        <View style={{ flexShrink: 1 }}><T v="head">{money(total)}</T><T v="small">{plural(count, 'item')}, before delivery</T></View>
        <Btn title="Book pickup" onPress={() => router.push('/checkout')} style={{ flex: 1, maxWidth: 210 }} />
      </Row>
    ) : undefined}>
      <Load of={shop}>{() => (
        <>
          <View style={{ backgroundColor: C.paper, paddingTop: inset.top + 12, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }}>
            <Row between style={{ marginBottom: 14 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => goBack('/')}><Icon name="back" weight={2.2} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={s.favourite ? 'Remove from favourites' : 'Add to favourites'} hitSlop={12} onPress={heart}><Icon name="heart" size={25} color={C.rose} fill={s.favourite ? C.rose : 'none'} /></Pressable>
            </Row>
            <Row gap={14} style={{ alignItems: 'flex-start' }}>
              <ShopPicture s={s} size={78} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="title">{s.name}</T>
                <Row gap={10} style={{ flexWrap: 'wrap' }}><Rating rating={s.rating} count={s.ratingCount} /><T v="small">{s.kind === 'hotel' ? 'Hotel' : 'Laundry'}{s.km != null ? ` · ${s.km} km` : ''}</T></Row>
                <T v="small">{s.address}</T>
              </View>
            </Row>
            {s.about ? <T style={{ marginTop: 12 }}>{s.about}</T> : null}
            <Row style={{ marginTop: 14 }} gap={0}>
              {[['Ready in', hours(s.turnaroundHours)], ['Express', s.express ? `${s.expressHours} h (+${s.expressPct}%)` : 'No'], ['Minimum', s.minOrder ? money(s.minOrder) : 'None']].map(([a, b], i) => (
                <View key={a} style={{ flex: 1, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.line }}><T v="small">{a}</T><T v="strong" style={{ fontSize: 15 }}>{b}</T></View>
              ))}
            </Row>
          </View>
          <View style={{ padding: 16 }}>
            {!s.accepting ? <Notice tone="amber" icon="clock" text="This shop is not taking orders right now." /> : !s.open ? <Notice tone="amber" icon="clock" text={`Closed now. Open ${s.hours}. You can book a later pickup.`} /> : null}
            {s.coupons.slice(0, 2).map((c: any) => <Row key={c.id} style={{ marginBottom: 8 }}><LaundryTag code={c.code} /><T v="small" color={C.ink} style={{ flex: 1 }}>{c.title}</T></Row>)}
            <View style={{ marginVertical: 8 }}><Segments items={[{ id: 'prices', label: 'Services and prices' }, { id: 'reviews', label: 'Reviews', count: s.ratingCount }]} value={tab} onChange={setTab} /></View>
            {tab === 'prices' ? categories.filter((c: any) => s.categories.includes(c.id)).map((c: any) => (
              <Card key={c.id} style={{ paddingBottom: 4 }}>
                <Row style={{ marginBottom: 4 }}><Icon name={c.icon} color={C.neel} size={26} /><T v="head">{c.name}</T></Row>
                {s.services.filter((x: any) => x.category === c.id).map((x: any) => {
                  const n = mine?.items[x.id]?.qty || 0;
                  return (
                    <Row key={x.id} between style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                      <View style={{ flex: 1 }}><T v="strong">{x.name}</T>{x.note ? <T v="small">{x.note}</T> : null}<T v="small" color={C.ink} style={{ fontFamily: F.semi }}>{perUnit(x.price, x.unit)}</T></View>
                      {n ? <Stepper value={n} unit={x.unit === 'kg' ? 'kg' : ''} step={x.unit === 'kg' ? 0.5 : 1} onChange={(v) => change(x, v)} /> : <Btn title="Add" small kind="soft" onPress={() => change(x, x.unit === 'kg' ? 3 : 1)} style={{ minWidth: 82 }} />}
                    </Row>
                  );
                })}
              </Card>
            )) : s.reviews.length ? s.reviews.map((r: any) => (
              <Card key={r.id}>
                <Row between><T v="strong">{r.name}</T><Stars value={r.stars} size={15} /></Row>
                {r.comment ? <T style={{ marginTop: 6 }}>{r.comment}</T> : null}
                {r.reply ? <View style={{ marginTop: 10, paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: C.neelSoft }}><T v="small">{s.name} replied</T><T v="small" color={C.ink}>{r.reply}</T></View> : null}
              </Card>
            )) : <T v="small" center style={{ paddingVertical: 28 }}>No written reviews yet.</T>}
            {tab === 'prices' ? <T v="small" center style={{ marginTop: 6 }}>For items sold by weight, tell us roughly how much. The shop weighs your clothes and you see the final bill.</T> : null}
            {s.kind === 'hotel' ? <View style={{ alignItems: 'center', marginTop: 10 }}><Badge text="Washed by a hotel laundry" tone="blue" /></View> : null}
          </View>
        </>
      )}</Load>
    </Screen>
  );
}
