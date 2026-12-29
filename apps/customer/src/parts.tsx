// Pieces used on more than one customer screen.

import { router } from 'expo-router';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { absolute, Badge, C, Card, F, hours, Icon, LaundryTag, money, perUnit, Rating, Row, StatusBadge, T } from '@laundry/shared';

export function ShopRow({ s }: { s: any }) {
  const live = s.open && s.accepting;
  return (
    <Card onPress={() => router.push(`/shop/${s.id}`)} label={s.name} style={{ flexDirection: 'row', gap: 14, padding: 12 }}>
      <ShopPicture s={s} size={92} faded={!live} />
      <View style={{ flex: 1, gap: 3 }}>
        <T v="head" lines={1}>{s.name}</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Rating rating={s.rating} count={s.ratingCount} />
          <T v="small">{s.kind === 'hotel' ? 'Hotel' : 'Laundry'}{s.km != null ? ` · ${s.km} km` : ''}</T>
        </Row>
        <T v="small">Back in {hours(s.turnaroundHours)}{s.express ? `, express ${s.expressHours} h` : ''}</T>
        <Row between>
          {s.from ? <T v="strong" style={{ fontFamily: F.bold }}>From {perUnit(s.from.price, s.from.unit)}</T> : <View />}
          {!live ? <Badge text={s.accepting ? 'Closed now' : 'Not taking orders'} /> : null}
        </Row>
        {s.offer ? <Row gap={5}><Icon name="tag" size={14} color={C.leaf} /><T v="small" color={C.leaf} style={{ fontFamily: F.semi, flex: 1 }} lines={1}>{s.offer}</T></Row> : null}
      </View>
    </Card>
  );
}

export function ShopPicture({ s, size, faded }: { s: any; size: number; faded?: boolean }) {
  const hotel = s.kind === 'hotel';
  return (
    <View style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: hotel ? C.ink : C.neelSoft, alignItems: 'center', justifyContent: 'center', opacity: faded ? 0.55 : 1 }}>
      {s.photo ? <Image source={{ uri: absolute(s.photo) }} style={{ width: size, height: size }} /> : <Icon name={hotel ? 'hotel' : 'wash'} size={size * 0.48} color={hotel ? C.marigold : C.neel} />}
    </View>
  );
}

export function OrderRow({ o }: { o: any }) {
  return (
    <Card onPress={() => router.push(`/order/${o.id}`)} label={`Order ${o.code}`}>
      <Row between><LaundryTag code={o.code} /><StatusBadge status={o.status} /></Row>
      <T v="head" style={{ marginTop: 10 }}>{o.shop.name}</T>
      <T v="small" lines={1}>{o.itemSummary}</T>
      <Row between style={{ marginTop: 8 }}>
        <T v="small">{o.status === 'delivered' ? `Delivered ${o.deliveredLabel}` : o.createdLabel}</T>
        <T v="strong">{money(o.total)}</T>
      </Row>
    </Card>
  );
}

/** Coupons side by side, shaped like tickets. */
export function OfferStrip({ offers }: { offers: any[] }) {
  if (!offers.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
      {offers.map((c) => (
        <Pressable key={c.id} accessibilityRole="button" onPress={() => (c.shopId ? router.push(`/shop/${c.shopId}`) : router.push('/offers'))} style={{ width: 236, backgroundColor: C.marigoldSoft, borderRadius: 16, padding: 14, gap: 8, justifyContent: 'space-between' }}>
          <T v="strong" color={C.marigoldInk} style={{ fontFamily: F.bold }}>{c.title}</T>
          <Row between><T v="small" color={C.marigoldInk} style={{ letterSpacing: 1.2, fontFamily: F.bold }}>{c.code}</T><T v="small" color={C.marigoldInk} lines={1} style={{ flexShrink: 1 }}>{c.shopName || 'All shops'}</T></Row>
        </Pressable>
      ))}
    </ScrollView>
  );
}
