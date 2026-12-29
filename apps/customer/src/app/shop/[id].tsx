import { router, useLocalSearchParams } from 'expo-router';
import { ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Art, Btn, C, Card, CATEGORY_ART, Cover, dealBig, dealSmall, del, F, goBack, hours, Icon, ItemPicture, Load, money, Notice, perUnit, plural, post, RatePill, RoundBtn, Row, Screen, share, Sheet, Skeleton, Stars, T,
  BRAND, useAction, useApi, useToast,
} from '@laundry/shared';
import { AddBtn } from '../../parts';
import { cartTotal, useApp, useCategories } from '../../state';

export default function Shop() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const { place, cart } = useApp();
  const categories = useCategories();
  const toast = useToast();
  const { run } = useAction();
  const shop = useApi(`/shops/${id}${place ? `?lat=${place.lat}&lng=${place.lng}` : ''}`, { poll: 120000 });
  const [sheet, setSheet] = useState<'' | 'menu' | 'reviews'>('');
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const spots = useRef<Record<string, number>>({});
  const listTop = useRef(0);
  const s = shop.data;
  const mine = cart && s && cart.shopId === s.id ? cart : null;
  const heart = () => run(async () => {
    shop.setData({ ...s, favourite: !s.favourite });
    await (s.favourite ? del(`/favourites/${s.id}`) : post(`/favourites/${s.id}`));
  });
  const tell = async () => { if ((await share(`${s.name} on ${BRAND.name}: laundry with pickup and delivery. ${s.address}`)) === 'copied') toast('Copied. Paste it to a friend.'); };
  const total = cartTotal(mine);
  const count = mine ? Object.keys(mine.items).length : 0;
  // The shop's deal the basket is closest to, so it is clear how much is missing.
  const next = s?.deal && total && total < s.deal.minOrder ? s.deal.minOrder - total : 0;
  const reached = s?.deal && total && total >= s.deal.minOrder;
  const sections = s ? categories.filter((c: any) => s.categories.includes(c.id)).map((c: any) => ({ ...c, items: s.services.filter((x: any) => x.category === c.id) })) : [];

  return (
    <Screen
      pad={false} bg={C.paper} scroller={page} onRefresh={shop.reload}
      over={s && sections.length > 1 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setSheet('menu')} style={{ alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.ink, borderRadius: 24, height: 48, paddingHorizontal: 20, boxShadow: '0 6px 18px rgba(19,26,58,0.3)' }}>
          <Icon name="menu" size={19} color="#fff" weight={2.4} /><T v="strong" color="#fff" style={{ fontFamily: F.bold }}>Menu</T>
        </Pressable>
      ) : undefined}
      footer={mine ? (
        <>
          {next || reached ? (
            <Row gap={8} style={{ backgroundColor: reached ? C.leafSoft : C.marigoldSoft, marginHorizontal: -16, marginTop: -16, marginBottom: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
              <Art name="ticket" size={26} /><T v="small" color={reached ? '#0A5A3F' : C.marigoldInk} style={{ flex: 1, fontFamily: F.semi }}>{reached ? `You can use ${dealBig(s.deal)} at checkout` : `Add ${money(next)} more for ${dealBig(s.deal)}`}</T>
            </Row>
          ) : null}
          <Row between>
            <View style={{ flexShrink: 1 }}><T v="head">{money(total)}</T><T v="small">{plural(count, 'item')}, before delivery</T></View>
            <Btn title="Book pickup" onPress={() => router.push('/checkout')} style={{ flex: 1, maxWidth: 220 }} />
          </Row>
        </>
      ) : undefined}
    >
      <Load of={shop} wait={<Skeleton rows={4} height={170} style={{ padding: 16 }} />}>{() => (
        <>
          <View style={{ height: 212 + inset.top, overflow: 'hidden' }}><Cover shop={s} height={244 + inset.top} /></View>
          <Row between style={{ position: 'absolute', left: 14, right: 14, top: inset.top + 10 }}>
            <RoundBtn icon="back" label="Back" onPress={() => goBack('/')} />
            <Row><RoundBtn icon="share" label="Share this shop" onPress={tell} /><RoundBtn icon="heart" color={C.rose} fill={s.favourite ? C.rose : 'none'} label={s.favourite ? 'Remove from favourites' : 'Add to favourites'} onPress={heart} /></Row>
          </Row>
          <View style={{ marginTop: -46, marginHorizontal: 14, backgroundColor: C.paper, borderRadius: 24, padding: 18, boxShadow: '0 4px 20px rgba(19,26,58,0.13)' }}>
            <Row between style={{ alignItems: 'flex-start' }}>
              <T v="display" style={{ flex: 1, fontSize: 27, lineHeight: 31 }}>{s.name}</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Read reviews" onPress={() => setSheet('reviews')} style={{ alignItems: 'flex-end', gap: 3 }}><RatePill rating={s.rating} />{s.ratingCount ? <T v="small" style={{ fontSize: 13, textDecorationLine: 'underline' }}>{plural(s.ratingCount, 'rating')}</T> : null}</Pressable>
            </Row>
            <T v="small" style={{ marginTop: 4 }}>{s.kind === 'hotel' ? 'Hotel laundry' : 'Laundry'}{s.km != null ? ` · ${s.km} km` : ''} · {s.address}</T>
            {s.about ? <T style={{ marginTop: 9, fontSize: 15, lineHeight: 21 }}>{s.about}</T> : null}
            <Row style={{ marginTop: 15, backgroundColor: C.mist, borderRadius: 15, paddingVertical: 11, paddingHorizontal: 14 }} gap={0}>
              {[['Back in', hours(s.turnaroundHours)], ['Express', s.express ? `${s.expressHours} hours` : 'No'], ['Minimum', s.minOrder ? money(s.minOrder) : 'None']].map(([a, b], i) => (
                <View key={a} style={{ flex: 1, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: '#D3D9EA' }}><T v="small">{a}</T><T v="strong" style={{ fontSize: 15.5, fontFamily: F.bold }}>{b}</T></View>
              ))}
            </Row>
          </View>
          {s.coupons.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 14 }}>
              {s.coupons.map((c: any) => (
                <Row key={c.id} gap={11} style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 16, paddingVertical: 9, paddingLeft: 10, paddingRight: 16 }}>
                  <Art name={c.kind === 'delivery' ? 'rider' : 'ticket'} size={40} width={44} /><View><T v="strong" style={{ fontFamily: F.bold }}>{dealBig(c)}</T><T v="small" style={{ fontSize: 13.5 }}>{c.code} · {dealSmall(c)}</T></View>
                </Row>
              ))}
            </ScrollView>
          ) : null}
          <View style={{ paddingHorizontal: 14, paddingTop: 16 }} onLayout={(e) => { listTop.current = e.nativeEvent.layout.y; }}>
            {!s.accepting ? <Notice tone="amber" icon="clock" text="This shop is not taking orders right now." /> : !s.open ? <Notice tone="amber" icon="clock" text={`Closed now. Open ${s.hours}. You can book a later pickup.`} /> : null}
            {sections.map((c: any) => (
              <View key={c.id} onLayout={(e) => { spots.current[c.id] = e.nativeEvent.layout.y; }} style={{ marginBottom: 14 }}>
                <T v="title" style={{ marginBottom: 2 }}>{c.name}</T>
                {c.items.map((x: any, i: number) => (
                  <Row key={x.id} gap={14} style={{ alignItems: 'flex-start', paddingTop: 15, paddingBottom: 18, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                    <View style={{ flex: 1, gap: 3 }}>
                      {x.best ? <Row gap={5}><Icon name="star" size={14} color={C.marigold} fill={C.marigold} /><T v="small" color="#8A5A00" style={{ fontFamily: F.bold, fontSize: 13.5 }}>Ordered most here</T></Row> : null}
                      <T v="head">{x.name}</T>
                      <T v="strong" style={{ fontSize: 16.5 }}>{perUnit(x.price, x.unit)}</T>
                      {x.note ? <T v="small" style={{ marginTop: 3 }}>{x.note}</T> : null}
                    </View>
                    <View style={{ width: 118, alignItems: 'center' }}><ItemPicture item={x} size={118} /><View style={{ marginTop: -23 }}><AddBtn shop={s} item={x} /></View></View>
                  </Row>
                ))}
              </View>
            ))}
            <T v="small" center style={{ marginVertical: 6, paddingHorizontal: 10 }}>For items sold by weight, tell us roughly how much. The shop weighs your clothes and you see the final bill.</T>
          </View>
        </>
      )}</Load>
      <Sheet open={sheet === 'menu'} onClose={() => setSheet('')} title="Menu">
        {sections.map((c: any) => (
          <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.name} onPress={() => { setSheet(''); page.current?.scrollTo({ y: listTop.current + spots.current[c.id] - 10, animated: true }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 }}>
            <Art name={CATEGORY_ART[c.id]} size={44} /><T v="strong" style={{ flex: 1 }}>{c.name}</T><T v="small">{c.items.length}</T>
          </Pressable>
        ))}
      </Sheet>
      <Sheet open={sheet === 'reviews'} onClose={() => setSheet('')} title="Reviews">
        {s?.reviews.length ? s.reviews.map((r: any) => (
          <Card key={r.id} style={{ backgroundColor: C.mist }}>
            <Row between><T v="strong">{r.name}</T><Stars value={r.stars} size={15} /></Row>
            {r.comment ? <T style={{ marginTop: 6 }}>{r.comment}</T> : null}
            {r.reply ? <View style={{ marginTop: 10, paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: '#C6CEF3' }}><T v="small">{s.name} replied</T><T v="small" color={C.ink}>{r.reply}</T></View> : null}
          </Card>
        )) : <T v="small" center style={{ paddingVertical: 28 }}>No written reviews yet.</T>}
      </Sheet>
    </Screen>
  );
}
