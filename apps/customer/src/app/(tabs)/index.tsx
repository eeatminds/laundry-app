import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, Art, Btn, C, CATEGORY_ART, Chip, Chips, Empty, F, Icon, Load, Radio, Row, Screen, Sheet, Skeleton, T, useAction, useApi, useSession, whereAmI } from '@laundry/shared';
import { Dock, ItemCard, OfferLine, ShopCard, useAgain } from '../../parts';
import { useApp, useCategories } from '../../state';

const SORTS = [{ id: 'near', label: 'Nearest' }, { id: 'rating', label: 'Top rated' }, { id: 'price', label: 'Lowest price' }, { id: 'fast', label: 'Fastest' }];
/** Four folders on top of the page. Each has its own colour. */
const FOLDERS = [
  { id: '', label: 'All', art: 'washer', back: '#141F80', front: C.neel, ink: '#fff', soft: '#D3DAFF', line: 'Fresh clothes, door to door' },
  { id: 'hotel', label: 'Hotels', art: 'uniform', back: '#0B1026', front: '#212B5C', ink: '#fff', soft: '#C6CCE4', line: 'Washed where the hotels wash' },
  { id: 'laundry', label: 'Laundries', art: 'fold', back: '#074B4B', front: C.teal, ink: '#fff', soft: '#C9ECE8', line: 'Your neighbourhood laundries' },
  { id: 'express', label: 'Express', art: 'rider', back: '#D08509', front: C.marigold, ink: C.ink, soft: '#573A00', line: 'When you need it back fast' },
];
const HINTS = ['saree', 'blanket', 'shirt', 'sneakers', 'curtain', 'suit'];

export default function Home() {
  const inset = useSafeAreaInsets();
  const { me, config } = useSession();
  const { place, addresses, choose } = useApp();
  const categories = useCategories();
  const { busy, run } = useAction();
  const { again, busy: repeating } = useAgain();
  const [folder, setFolder] = useState('');
  const [category, setCategory] = useState('');
  const [offersOnly, setOffersOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(false);
  const [sort, setSort] = useState('near');
  const [sheet, setSheet] = useState<'' | 'place' | 'sort'>('');
  const look = FOLDERS.find((f) => f.id === folder)!;

  const at = place ? `lat=${place.lat}&lng=${place.lng}` : '';
  const query = [at, `sort=${sort}`, category && `category=${category}`, folder === 'express' ? 'express=1' : folder && `kind=${folder}`, top && 'top=1', offersOnly && 'offers=1', open && 'open=1'].filter(Boolean).join('&');
  const shops = useApi<any[]>(place ? `/shops?${query}` : null, { poll: 60000 });
  const popular = useApi<any[]>(place ? `/popular?${at}` : null, { poll: 120000 });
  const offers = useApi<any[]>('/offers', { poll: 120000 });
  const orders = useApi<any[]>('/orders');
  const active = orders.data?.filter((o) => o.active) || [];
  // The last order of each shop, newest first.
  const past = (orders.data || []).filter((o, i, all) => o.status === 'delivered' && all.findIndex((x) => x.status === 'delivered' && x.shop.id === o.shop.id) === i).slice(0, 5);
  const here = () => run(async () => { choose({ ...(await whereAmI()), label: 'Near you', line: 'Current location' }); setSheet(''); });
  const demo = config?.demoPoint ? () => { choose({ ...config.demoPoint, label: 'Demo area', line: 'Indiranagar, Bengaluru' }); setSheet(''); } : null;
  const filtered = Boolean(category || offersOnly || open || top);
  const items = (popular.data || []).filter((x) => folder === '' || x.shop.kind === folder);

  return (
    <Screen pad={false} tabs dark={folder !== 'express'} bg={C.paper} over={<Dock active={active} />} onRefresh={() => Promise.all([shops.reload(), popular.reload(), offers.reload(), orders.reload()])}>
      <View style={{ backgroundColor: look.back, paddingTop: inset.top + 8 }}>
        <Row between style={{ paddingHorizontal: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change address" onPress={() => setSheet('place')} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
            <Row gap={6}><Icon name="pin" size={20} color={C.marigold} fill={folder === 'express' ? C.ink : 'none'} weight={2.2} /><T v="head" color="#fff">{place?.label || 'Set your address'}</T><Icon name="down" size={14} color="#fff" weight={2.8} /></Row>
            {place ? <T v="small" color={folder === 'express' ? '#fff' : look.soft} lines={1}>{place.line}</T> : null}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell" color="#fff" size={25} />
            {me?.unread ? <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: folder === 'express' ? '#fff' : C.marigold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T v="small" color={C.ink} style={{ fontSize: 11, lineHeight: 14, fontFamily: F.bold }}>{me.unread > 9 ? '9+' : me.unread}</T></View> : null}
          </Pressable>
        </Row>
        <Row gap={6} style={{ paddingHorizontal: 12, marginTop: 8, alignItems: 'flex-end' }}>
          {FOLDERS.map((f) => {
            const on = f.id === folder;
            return (
              <Pressable key={f.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={f.label} onPress={() => setFolder(f.id)} style={{ flex: 1, alignItems: 'center', paddingTop: on ? 9 : 7, paddingBottom: on ? 9 : 6, marginBottom: on ? 0 : 6, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: on ? 0 : 18, borderBottomRightRadius: on ? 0 : 18, backgroundColor: on ? f.front : 'rgba(255,255,255,0.13)' }}>
                <Art name={f.art} size={38} />
                <T v="small" color={on ? f.ink : '#fff'} style={{ fontFamily: on ? F.bold : F.semi, fontSize: 13.5, marginTop: 2 }}>{f.label}</T>
              </Pressable>
            );
          })}
        </Row>
      </View>
      <View style={{ backgroundColor: look.front, paddingTop: 14, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <Pressable accessibilityRole="search" accessibilityLabel="Search items and shops" onPress={() => router.push('/search')} style={{ marginHorizontal: 16, height: 52, borderRadius: 16, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15 }}>
          <Icon name="search" size={21} color={C.neel} weight={2.2} /><Hint />
        </Pressable>
        <T v="title" color={look.ink} style={{ marginHorizontal: 16, marginTop: 18, fontSize: 25, lineHeight: 29 }}>{look.line}</T>
        {offers.data?.length ? <View style={{ marginTop: 8 }}><OfferLine offers={offers.data.filter((c) => folder === '' || folder === 'express' || !c.shopId || shops.data?.some((s) => s.id === c.shopId))} rope={folder === 'express' ? '#6B4600' : '#fff'} /></View> : null}
      </View>

      {place ? (
        <View style={{ paddingTop: 22, gap: 26 }}>
          <View>
            <Title>What needs a wash?</Title>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 10 }}>
              {categories.map((c: any) => {
                const on = category === c.id;
                return (
                  <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={c.name} onPress={() => setCategory(on ? '' : c.id)} style={{ width: 92, alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: on ? C.neelSoft : C.mist, borderWidth: 2.5, borderColor: on ? C.neel : C.mist, alignItems: 'center', justifyContent: 'center' }}><Art name={CATEGORY_ART[c.id]} size={56} /></View>
                    {on ? <View style={{ position: 'absolute', top: 0, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: C.neel, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={13} color="#fff" weight={3.4} /></View> : null}
                    <T v="small" center color={on ? C.neelDark : C.ink} style={{ fontFamily: on ? F.bold : F.medium, fontSize: 13.5, lineHeight: 17 }}>{c.name}</T>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {!filtered && !folder && past.length ? (
            <View>
              <Title>Order again</Title>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
                {past.map((o) => (
                  <View key={o.id} style={{ width: 268, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, padding: 14 }}>
                    <T v="strong" lines={1}>{o.shop.name}</T><T v="small" lines={1}>{o.itemSummary}</T>
                    <Btn title="Order again" small kind="soft" icon="repeat" loading={repeating === String(o.id)} onPress={() => again(o.id)} style={{ marginTop: 10 }} />
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {!filtered && folder !== 'express' && items.length ? (
            <View>
              <Title>{items.some((x) => x.sold) ? 'Popular near you' : 'Good to start with'}</Title>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}>{items.map((x) => <ItemCard key={x.id} x={x} />)}</ScrollView>
            </View>
          ) : null}

          <View style={{ paddingHorizontal: 16 }}>
            <Load of={shops} wait={<Skeleton rows={3} height={210} />}>{(list) => (
              <>
                <T v="title" style={{ marginBottom: 12 }}>{list.length ? `${list.length} ${list.length === 1 ? 'place' : 'places'} for ${category ? categories.find((c: any) => c.id === category)?.name.toLowerCase() : 'your clothes'}` : 'Shops'}</T>
                <Chips>
                  <Chip title={SORTS.find((s) => s.id === sort)!.label} icon="swap" onPress={() => setSheet('sort')} />
                  <Chip title="With offers" on={offersOnly} onPress={() => setOffersOnly(!offersOnly)} />
                  <Chip title="Rated 4+" on={top} onPress={() => setTop(!top)} />
                  <Chip title="Open now" on={open} onPress={() => setOpen(!open)} />
                </Chips>
                <View style={{ height: 16 }} />
                {list.length ? list.map((s: any, i: number) => <Appear key={s.id} delay={Math.min(i, 4) * 60}><ShopCard s={s} /></Appear>) : filtered || folder ? (
                  <Empty icon="search" art="bag" title="Nothing here" text="Remove a filter or look in another folder." action="Clear filters" onAction={() => { setCategory(''); setOffersOnly(false); setTop(false); setOpen(false); setFolder(''); }} />
                ) : (
                  <Empty icon="pin" art="shakehands" title="No shops here yet" text={`We have no hotel or laundry within ${config?.radiusKm || 10} km of this place.`} action={demo ? 'Show the demo area' : 'Change address'} onAction={demo || (() => setSheet('place'))} />
                )}
              </>
            )}</Load>
          </View>
        </View>
      ) : addresses ? (
        <View style={{ paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center' }}>
          <Art name="rider" size={112} style={{ marginTop: 8 }} />
          <T v="title" center style={{ marginTop: 6 }}>Where should we pick up?</T>
          <T v="small" center style={{ marginTop: 4, marginBottom: 18, maxWidth: 300 }}>We show hotels and laundries near you, with their prices.</T>
          <Btn title="Use my current location" icon="nav" onPress={here} loading={Boolean(busy)} style={{ alignSelf: 'stretch' }} />
          <Btn title="Set my address" kind="soft" icon="pin" onPress={() => router.push('/address-edit')} style={{ alignSelf: 'stretch', marginTop: 10 }} />
          {demo ? <Btn title="Show the demo area" kind="ghost" onPress={demo} style={{ marginTop: 4 }} /> : null}
        </View>
      ) : null}

      <Sheet open={sheet === 'place'} onClose={() => setSheet('')} title="Pickup address">
        {addresses?.map((a) => (
          <Radio key={a.id} on={place?.addressId === a.id} title={a.label} note={`${a.house}, ${a.area}`} onPress={() => { choose({ lat: a.lat, lng: a.lng, label: a.label, line: `${a.house}, ${a.area}`, addressId: a.id }); setSheet(''); }} />
        ))}
        <Btn title="Use my current location" icon="nav" kind="soft" onPress={here} loading={Boolean(busy)} />
        <Btn title="Add a new address" icon="plus" onPress={() => { setSheet(''); router.push('/address-edit'); }} style={{ marginTop: 10 }} />
        {demo ? <Btn title="Show the demo area" kind="ghost" onPress={demo} style={{ marginTop: 6 }} /> : null}
      </Sheet>
      <Sheet open={sheet === 'sort'} onClose={() => setSheet('')} title="Sort shops">
        {SORTS.map((x) => <Radio key={x.id} on={x.id === sort} title={x.label} onPress={() => { setSort(x.id); setSheet(''); }} />)}
      </Sheet>
    </Screen>
  );
}
const Title = ({ children }: { children: string }) => <T v="title" style={{ marginHorizontal: 16, marginBottom: 13 }}>{children}</T>;

/** The words in the search box change every few seconds, to show what can be found. */
function Hint() {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), 2600); return () => clearInterval(t); }, []);
  return <Row gap={5} style={{ flex: 1 }}><T color={C.mute}>Search for</T><Appear key={n}><T v="strong" color={C.mute}>{HINTS[n % HINTS.length]}</T></Appear></Row>;
}
