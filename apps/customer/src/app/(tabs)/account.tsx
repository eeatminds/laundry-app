import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art, C, Card, F, Icon, ListRow, money, Row, Screen, T, useAsk, useSession } from '@laundry/shared';
import { useApp } from '../../state';

export default function Account() {
  const { me, logout } = useSession();
  const { setMode } = useApp();
  const ask = useAsk();
  const inset = useSafeAreaInsets();
  if (!me) return <Screen title="Account" tabs>{null}</Screen>;
  const tile = (art: string, title: string, note: string, to: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => router.push(to as any)} style={({ pressed }) => ({ flex: 1, backgroundColor: C.paper, borderRadius: 20, padding: 15, opacity: pressed ? 0.8 : 1 })}>
      <Art name={art} size={46} /><T v="strong" style={{ marginTop: 9, fontFamily: F.bold }}>{title}</T><T v="small" lines={1}>{note}</T>
    </Pressable>
  );
  return (
    <Screen pad={false} tabs dark>
      <View style={{ backgroundColor: C.neel, paddingTop: inset.top + 22, paddingHorizontal: 18, paddingBottom: 78, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={() => router.push('/profile')}>
          <Row gap={14}>
            <View style={{ flex: 1 }}><T v="display" color="#fff" style={{ fontSize: 29 }}>{me.name}</T><T color="#D3DAFF">+91 {me.phone}</T></View>
            <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" color="#fff" /></View>
          </Row>
        </Pressable>
        {me.saved ? <Row gap={9} style={{ marginTop: 16, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, paddingVertical: 7, paddingLeft: 9, paddingRight: 15 }}><Art name="coin" size={26} /><T v="strong" color="#fff">{money(me.saved)} saved with offers</T></Row> : null}
      </View>
      <View style={{ marginTop: -56, paddingHorizontal: 16 }}>
        <Row>{tile('wallet', 'Wallet', money(me.wallet), '/wallet')}{tile('rider', 'Plus', me.memberUntil ? `Until ${me.memberUntilLabel.split(',')[0]}` : 'Free delivery', '/plus')}</Row>
        <Row style={{ marginTop: 10, marginBottom: 12 }}>{tile('calendar', 'Repeat pickups', 'Weekly, by itself', '/repeat')}{tile('gift', 'Refer a friend', 'You both get money', '/refer')}</Row>
        <Card style={{ paddingVertical: 4 }}>
          <ListRow icon="pin" title="Addresses" onPress={() => router.push('/addresses')} />
          <ListRow icon="heart" title="Favourite shops" onPress={() => router.push('/favourites')} />
          <ListRow icon="bell" title="Notifications" onPress={() => router.push('/notifications')} />
          <ListRow icon="help" title="Help" onPress={() => router.push('/help')} last />
        </Card>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch to your shop" onPress={() => { setMode('partner'); router.replace('/partner'); }} style={{ backgroundColor: C.ink, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 }}>
          <Art name="shakehands" size={56} /><View style={{ flex: 1 }}><T v="head" color="#fff">Run a hotel or laundry?</T><T v="small" color="#C6CCE4">Open your shop side and take orders</T></View><Icon name="next" size={17} color="#fff" weight={2.4} />
        </Pressable>
        <Card style={{ paddingVertical: 4 }}>
          <ListRow icon="logout" title="Log out" danger last onPress={async () => { if (await ask({ title: 'Log out?', yes: 'Log out' })) logout(); }} />
        </Card>
      </View>
    </Screen>
  );
}
