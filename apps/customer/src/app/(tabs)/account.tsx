import { router } from 'expo-router';
import { Avatar, Badge, Card, ListRow, money, Row, Screen, T, useAsk, useSession } from '@laundry/shared';
import { View } from 'react-native';
import { useApp } from '../../state';

export default function Account() {
  const { me, logout } = useSession();
  const { setMode } = useApp();
  const ask = useAsk();
  if (!me) return <Screen title="Account" tabs>{null}</Screen>;
  return (
    <Screen title="Account" tabs>
      <Card onPress={() => router.push('/profile')} label="Edit profile">
        <Row gap={14}><Avatar name={me.name} size={56} /><View style={{ flex: 1 }}><T v="head">{me.name}</T><T v="small">+91 {me.phone}</T></View>{me.memberUntil ? <Badge text="Plus" tone="amber" /> : null}</Row>
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="wallet" title="Wallet" note={money(me.wallet)} onPress={() => router.push('/wallet')} />
        <ListRow icon="bolt" title="Plus membership" note={me.memberUntil ? `Until ${me.memberUntilLabel}` : 'Free pickup and delivery'} onPress={() => router.push('/plus')} />
        <ListRow icon="pin" title="Addresses" onPress={() => router.push('/addresses')} />
        <ListRow icon="heart" title="Favourite shops" onPress={() => router.push('/favourites')} />
        <ListRow icon="gift" title="Refer a friend" onPress={() => router.push('/refer')} />
        <ListRow icon="help" title="Help" onPress={() => router.push('/help')} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="shop" title="Switch to your shop" note="For hotels and laundries" onPress={() => { setMode('partner'); router.replace('/partner'); }} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="logout" title="Log out" danger last onPress={async () => { if (await ask({ title: 'Log out?', yes: 'Log out' })) logout(); }} />
      </Card>
    </Screen>
  );
}
