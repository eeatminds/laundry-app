import { router } from 'expo-router';
import { View } from 'react-native';
import { Card, ListRow, Rating, Row, Screen, T, money, useAsk, useSession, hours } from '@laundry/shared';
import { ShopPicture } from '../../../parts';
import { useApp } from '../../../state';

export default function ShopHome() {
  const { shop, setMode } = useApp();
  const { logout } = useSession();
  const ask = useAsk();
  if (!shop) return null;
  const edit = (part: string) => () => router.push({ pathname: '/partner/edit', params: { part } });
  return (
    <Screen title="Your shop" tabs>
      <Card onPress={edit('profile')} label="Edit shop profile"><Row gap={14}><ShopPicture s={shop} size={64} /><View style={{ flex: 1 }}><T v="head">{shop.name}</T><T v="small">{shop.kind === 'hotel' ? 'Hotel' : 'Laundry'}</T><Rating rating={shop.rating} count={shop.ratingCount} /></View></Row></Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="edit" title="Name, photo and about" onPress={edit('profile')} />
        <ListRow icon="pin" title="Address and phone" note={shop.address || 'Not set'} onPress={edit('place')} />
        <ListRow icon="clock" title="Hours, holidays and speed" note={`${shop.hours}, ready in ${hours(shop.turnaroundHours)}`} onPress={edit('hours')} />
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
