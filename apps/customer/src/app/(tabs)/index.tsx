import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, C, Card, Chip, Chips, Empty, F, Icon, LaundryTag, Load, ORDER_STATUS, Row, Screen, Segments, Sheet, T, useAction, useApi, useSession, whereAmI } from '@laundry/shared';
import { CareTrack } from '../../track';
import { OfferStrip, ShopRow } from '../../parts';
import { useApp, useCategories } from '../../state';

const SORTS = [{ id: 'near', label: 'Nearest' }, { id: 'rating', label: 'Top rated' }, { id: 'price', label: 'Lowest price' }, { id: 'fast', label: 'Fastest' }];

export default function Home() {
  const inset = useSafeAreaInsets();
  const { me, config } = useSession();
  const { place, addresses, choose } = useApp();
  const categories = useCategories();
  const { busy, run } = useAction();
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [express, setExpress] = useState(false);
  const [top, setTop] = useState(false);
  const [sort, setSort] = useState('near');
  const [sheet, setSheet] = useState<'' | 'place' | 'sort'>('');
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 350); return () => clearTimeout(t); }, [typed]);

  const query = place ? new URLSearchParams({ lat: String(place.lat), lng: String(place.lng), sort, ...(q ? { q } : {}), ...(category ? { category } : {}), ...(kind ? { kind } : {}), ...(express ? { express: '1' } : {}), ...(top ? { top: '1' } : {}) }).toString() : '';
  const shops = useApi<any[]>(place ? `/shops?${query}` : null, { poll: 60000 });
  const offers = useApi<any[]>('/offers', { poll: 120000 });
  const orders = useApi<any[]>('/orders');
  const active = orders.data?.filter((o) => o.active) || [];
  const here = () => run(async () => { choose({ ...(await whereAmI()), label: 'Near you', line: 'Current location' }); setSheet(''); });
  const filtered = Boolean(q || category || kind || express || top);

  return (
    <Screen pad={false} tabs onRefresh={() => Promise.all([shops.reload(), offers.reload(), orders.reload()])}>
      <View style={{ backgroundColor: C.neel, paddingTop: inset.top + 12, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }}>
        <Row between>
          <Pressable accessibilityRole="button" accessibilityLabel="Change address" onPress={() => setSheet('place')} style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}>
            <Row gap={6}><Icon name="pin" size={19} color="#fff" /><T v="head" color="#fff">{place?.label || 'Set your address'}</T><Icon name="down" size={14} color="#fff" weight={2.6} /></Row>
            {place ? <T v="small" color="#D3DAFF" lines={1}>{place.line}</T> : null}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell" color="#fff" size={25} />
            {me?.unread ? <View style={{ position: 'absolute', top: 7, right: 7, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.marigold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T v="small" style={{ fontSize: 11, lineHeight: 14, fontFamily: F.bold }}>{me.unread > 9 ? '9+' : me.unread}</T></View> : null}
          </Pressable>
        </Row>
        <Row style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, marginTop: 12 }}>
          <Icon name="search" size={20} color={C.mute} />
          <TextInput accessibilityLabel="Search" value={typed} onChangeText={setTyped} placeholder="Search a shop, saree, blanket…" placeholderTextColor="#6F7896" style={{ flex: 1, minWidth: 0, minHeight: 50, fontFamily: F.medium, fontSize: 16, color: C.ink, outlineStyle: 'none' } as any} />
          {typed ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setTyped('')}><Icon name="close" size={18} color={C.mute} /></Pressable> : null}
        </Row>
      </View>

      <View style={{ padding: 16, gap: 16 }}>
        {active.map((o) => (
          <Card key={o.id} onPress={() => router.push(`/order/${o.id}`)} label={`Follow order ${o.code}`} style={{ marginBottom: 0 }}>
            <Row between><T v="strong" style={{ flex: 1 }}>{ORDER_STATUS[o.status].label}</T><LaundryTag code={o.code} /></Row>
            <T v="small" style={{ marginBottom: 12 }}>{o.shop.name}</T>
            <CareTrack status={o.status} />
          </Card>
        ))}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>
          {categories.map((c: any) => {
            const on = category === c.id;
            return (
              <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={c.name} onPress={() => setCategory(on ? '' : c.id)} style={{ width: 82, alignItems: 'center', gap: 7 }}>
                <View style={{ width: 62, height: 62, borderRadius: 16, backgroundColor: on ? C.neel : C.paper, alignItems: 'center', justifyContent: 'center' }}><Icon name={c.icon} size={32} color={on ? '#fff' : C.neel} /></View>
                <T v="small" center color={C.ink} style={{ fontFamily: on ? F.bold : F.medium, fontSize: 13.5, lineHeight: 17 }}>{c.name}</T>
              </Pressable>
            );
          })}
        </ScrollView>

        {!filtered && offers.data ? <OfferStrip offers={offers.data} /> : null}

        {place ? (
          <>
            <Chips>
              <Chip title={SORTS.find((s) => s.id === sort)!.label} icon="swap" onPress={() => setSheet('sort')} />
              <Chip title="Hotels" on={kind === 'hotel'} onPress={() => setKind(kind === 'hotel' ? '' : 'hotel')} />
              <Chip title="Laundries" on={kind === 'laundry'} onPress={() => setKind(kind === 'laundry' ? '' : 'laundry')} />
              <Chip title="Express" on={express} onPress={() => setExpress(!express)} />
              <Chip title="Rated 4+" on={top} onPress={() => setTop(!top)} />
            </Chips>
            <Load of={shops}>{(list) => list.length ? (
              <View><T v="head" style={{ marginBottom: 10 }}>{list.length} near {place.label === 'Near you' ? 'you' : place.label.toLowerCase()}</T>{list.map((s: any) => <ShopRow key={s.id} s={s} />)}</View>
            ) : filtered ? (
              <Empty icon="search" title="No match" text="Try another word or remove a filter." action="Clear filters" onAction={() => { setTyped(''); setQ(''); setCategory(''); setKind(''); setExpress(false); setTop(false); }} />
            ) : (
              <Empty icon="pin" title="No shops here yet" text={`We have no hotel or laundry within ${config?.radiusKm || 10} km of this place.`} action={config?.demoPoint ? 'Show the demo area' : 'Change address'} onAction={() => (config?.demoPoint ? choose({ ...config.demoPoint, label: 'Demo area', line: 'Indiranagar, Bengaluru' }) : setSheet('place'))} />
            )}</Load>
          </>
        ) : addresses ? (
          <Empty icon="pin" title="Where should we pick up?" text="Set your address to see hotels and laundries near you, with their prices." action="Set my address" onAction={() => setSheet('place')} />
        ) : null}
      </View>

      <Sheet open={sheet === 'place'} onClose={() => setSheet('')} title="Pickup address">
        {addresses?.map((a) => (
          <Card key={a.id} onPress={() => { choose({ lat: a.lat, lng: a.lng, label: a.label, line: `${a.house}, ${a.area}`, addressId: a.id }); setSheet(''); }} label={a.label} style={{ backgroundColor: place?.addressId === a.id ? C.neelSoft : C.mist }}>
            <T v="strong">{a.label}</T><T v="small">{a.house}, {a.area}</T>
          </Card>
        ))}
        <Btn title="Use my current location" icon="nav" kind="soft" onPress={here} loading={Boolean(busy)} />
        <Btn title="Add a new address" icon="plus" onPress={() => { setSheet(''); router.push('/address-edit'); }} style={{ marginTop: 10 }} />
        {config?.demoPoint ? <Btn title="Show the demo area" kind="ghost" onPress={() => { choose({ ...config.demoPoint, label: 'Demo area', line: 'Indiranagar, Bengaluru' }); setSheet(''); }} style={{ marginTop: 6 }} /> : null}
      </Sheet>
      <Sheet open={sheet === 'sort'} onClose={() => setSheet('')} title="Sort shops">
        <Segments items={SORTS} value={sort} onChange={(id) => { setSort(id); setSheet(''); }} />
      </Sheet>
    </Screen>
  );
}
