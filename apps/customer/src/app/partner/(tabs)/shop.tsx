import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Card, Cover, ListRow, post, RatePill, Row, Screen, T, Toggle, money, useAction, useAsk, useSession, hours } from '@laundry/shared';
import { useApp } from '../../../state';

export default function ShopHome() {
  const { shop, setMode, reloadShops } = useApp();
  const { run } = useAction();
  const { logout } = useSession();
  const ask = useAsk();
  if (!shop) return null;
  const edit = (part: string) => () => router.push({ pathname: '/partner/edit', params: { part } });
  return (
    <Screen title="Your shop" tabs>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit shop profile" onPress={edit('profile')} style={{ borderRadius: 24, overflow: 'hidden', marginBottom: 12, backgroundColor: '#fff' }}>
        <Cover shop={shop} height={158} />
        <Row between style={{ padding: 16 }}><View style={{ flex: 1 }}><T v="title">{shop.name}</T><T v="small">{shop.kind === 'hotel' ? 'Hotel laundry' : 'Laundry'} · this is how customers see you</T></View><RatePill rating={shop.rating} /></Row>
      </Pressable>
      {shop.status === 'approved' ? (
        <Card style={{ paddingVertical: 8 }}><Toggle label="Accept orders by itself" hint="No need to tap Accept. Good when you always have room." on={shop.autoAccept} onChange={(on) => run(async () => { await post(`/partner/${shop.id}/auto-accept`, { on }); await reloadShops(); })} /></Card>
      ) : null}
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="edit" title="Name, photo and about" onPress={edit('profile')} />
        <ListRow icon="pin" title="Address and phone" note={shop.address || 'Not set'} onPress={edit('place')} />
        <ListRow icon="clock" title="Hours, holidays and speed" note={`${shop.hours}, ready in ${hours(shop.turnaroundHours)}`} onPress={edit('hours')} />
        <ListRow icon="handshake" title={shop.kind === 'hotel' ? 'Partner laundries' : 'Hotels you wash for'} note={shop.kind === 'hotel' ? 'Let a local laundry wash some orders' : 'Steady work from hotels near you'} onPress={() => router.push('/partner/links')} />
        <ListRow icon="bolt" title="Top spot" note={shop.featuredUntil ? `On until ${shop.featuredUntil}` : 'Be the first shop people see'} onPress={() => router.push('/partner/ads')} />
        <ListRow icon="tag" title="Offers" note={shop.offer || 'Bring in more orders'} onPress={() => router.push('/partner/coupons')} />
        <ListRow icon="star" title="Reviews and complaints" onPress={() => router.push('/partner/reviews')} />
        <ListRow icon="file" title="Documents and GST" onPress={edit('docs')} />
        <ListRow icon="card" title="Bank account" note={shop.bankAccount ? `Ends in ${shop.bankAccount.slice(-4)}` : 'Not set'} onPress={edit('bank')} />
        <ListRow icon="shop" title="Add another outlet" onPress={() => router.push('/partner/new')} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="help" title="Help" onPress={() => router.push('/help')} />
        <ListRow icon="swap" title="Switch to booking laundry" note="For your own clothes or hotel linen" onPress={() => { setMode('customer'); router.replace('/'); }} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}><ListRow icon="logout" title="Log out" danger last onPress={async () => { if (await ask({ title: 'Log out?', yes: 'Log out' })) logout(); }} /></Card>
      <T v="small" center>Minimum order {shop.minOrder ? money(shop.minOrder) : 'none'}</T>
    </Screen>
  );
}
