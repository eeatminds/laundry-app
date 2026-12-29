import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art, C, Card, Chip, Empty, F, goBack, Icon, ItemPicture, Load, perUnit, RatePill, Row, Screen, Segments, Skeleton, T, useApi, useSession } from '@laundry/shared';
import { AddBtn, Dock, ShopRow } from '../parts';
import { useApp } from '../state';

const IDEAS = [['Saree', 'saree'], ['Shirt', 'shirt'], ['Suit', 'suit'], ['Blanket', 'bed'], ['Curtain', 'curtain'], ['Sneakers', 'shoe'], ['Bed sheet', 'sheet'], ['Dress', 'dress']];

export default function Search() {
  const inset = useSafeAreaInsets();
  const { me } = useSession();
  const { place } = useApp();
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const key = `searches.${me?.id}`;
  useEffect(() => { AsyncStorage.getItem(key).then((v) => setRecent(v ? JSON.parse(v) : [])); }, [key]);
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  const found = useApi(place && q ? `/search?q=${encodeURIComponent(q)}&lat=${place.lat}&lng=${place.lng}` : null, { poll: 60000 });
  const keep = (word: string) => {
    if (word.length < 2) return;
    const next = [word, ...recent.filter((x) => x.toLowerCase() !== word.toLowerCase())].slice(0, 6);
    setRecent(next);
    AsyncStorage.setItem(key, JSON.stringify(next));
  };

  return (
    <Screen pad={false} over={<Dock />}>
      <Row gap={6} style={{ backgroundColor: C.paper, paddingTop: inset.top + 10, paddingBottom: 12, paddingHorizontal: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => goBack('/')} style={{ width: 38, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" weight={2.2} /></Pressable>
        <Row style={{ flex: 1, backgroundColor: C.mist, borderRadius: 15, paddingHorizontal: 14 }}>
          <Icon name="search" size={20} color={C.neel} weight={2.2} />
          <TextInput autoFocus accessibilityLabel="Search" value={typed} onChangeText={setTyped} onSubmitEditing={() => keep(typed.trim())} returnKeyType="search" placeholder="Search a shop, saree, blanket…" placeholderTextColor="#6F7896" style={{ flex: 1, minWidth: 0, minHeight: 50, fontFamily: F.medium, fontSize: 16.5, color: C.ink, outlineStyle: 'none' } as any} />
          {typed ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setTyped('')}><Icon name="close" size={18} color={C.mute} /></Pressable> : null}
        </Row>
      </Row>
      <View style={{ padding: 16 }}>
        {!place ? <Empty icon="pin" art="rider" title="Set your address first" text="Then we can search the shops near you." action="Set my address" onAction={() => router.push('/address-edit')} /> : !q ? (
          <>
            {recent.length ? (
              <>
                <Row between style={{ marginBottom: 10 }}><T v="head">Your last searches</T><Pressable accessibilityRole="button" hitSlop={10} onPress={() => { setRecent([]); AsyncStorage.removeItem(key); }}><T v="small" color={C.neel} style={{ fontFamily: F.semi }}>Clear</T></Pressable></Row>
                <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 24 }}>{recent.map((r) => <Chip key={r} title={r} icon="clock" onPress={() => setTyped(r)} />)}</Row>
              </>
            ) : null}
            <T v="head" style={{ marginBottom: 12 }}>Try one of these</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {IDEAS.map(([name, art]) => (
                <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} onPress={() => { setTyped(name); keep(name); }} style={{ width: '22.8%', alignItems: 'center', gap: 5, backgroundColor: C.paper, borderRadius: 16, paddingVertical: 12 }}>
                  <Art name={art} size={46} /><T v="small" color={C.ink} style={{ fontFamily: F.medium, fontSize: 13 }}>{name}</T>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <Load of={found} wait={<Skeleton rows={5} height={88} />}>{(r) => {
            const show = tab || (r.items.length ? 'items' : 'shops');
            if (!r.items.length && !r.shops.length) return <Empty icon="search" art="bag" title={`Nothing found for “${q}”`} text="Try another word, for example saree or blanket." />;
            return (
              <>
                <View style={{ marginBottom: 14 }}><Segments items={[{ id: 'items', label: 'Items', count: r.items.length }, { id: 'shops', label: 'Shops', count: r.shops.length }]} value={show} onChange={setTab} /></View>
                {show === 'shops' ? (r.shops.length ? r.shops.map((s: any) => <ShopRow key={s.id} s={s} />) : <T v="small" center style={{ paddingVertical: 24 }}>No shop has this name.</T>) : r.items.length ? r.items.map((x: any) => (
                  <Card key={x.id} style={{ flexDirection: 'row', gap: 13, alignItems: 'center', padding: 12 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${x.name} at ${x.shop.name}`} onPress={() => { keep(q); router.push(`/shop/${x.shop.id}`); }} style={{ flex: 1, flexDirection: 'row', gap: 13, alignItems: 'center' }}>
                      <ItemPicture item={x} size={74} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="strong" lines={2}>{x.name}</T><T v="small" lines={1}>{x.shop.name}</T>
                        <Row gap={8}><T v="strong" style={{ fontFamily: F.bold }}>{perUnit(x.price, x.unit)}</T><RatePill rating={x.shop.rating} /></Row>
                      </View>
                    </Pressable>
                    <AddBtn shop={x.shop} item={x} />
                  </Card>
                )) : <T v="small" center style={{ paddingVertical: 24 }}>No shop sells this item.</T>}
              </>
            );
          }}</Load>
        )}
      </View>
    </Screen>
  );
}
