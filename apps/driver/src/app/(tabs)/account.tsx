import { router } from 'expo-router';
import { View } from 'react-native';
import { absolute, Avatar, Card, del, ListRow, Rating, Row, Screen, T, useAction, useAsk, useSession } from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { PARTS } from '../../details';
import { stopTracking } from '../../tracking';

export default function Account() {
  const { me, logout } = useSession();
  const { home } = useDriver();
  const { run } = useAction();
  const ask = useAsk();
  const d = home.driver;
  const leave = async () => {
    if (!(await ask({ title: 'Log out?', body: d.online ? 'You will stop getting trips.' : undefined, yes: 'Log out' }))) return;
    await stopTracking();
    await logout();
  };
  const remove = () => run(async () => {
    if (!(await ask({ title: 'Delete your account?', body: 'Your documents, bank details and phone number are removed for good.', yes: 'Delete', danger: true }))) return;
    await del('/me');
    await stopTracking();
    await logout();
  });
  return (
    <Screen title="Account" tabs>
      <Card><Row gap={14}><Avatar uri={absolute(d.docs.photo?.url)} name={me?.name || ''} size={60} /><View style={{ flex: 1 }}><T v="head">{me?.name}</T><T v="small">+91 {me?.phone}</T><Rating rating={d.rating} count={d.ratingCount} /></View></Row></Card>
      <Card style={{ paddingVertical: 4 }}>
        {PARTS.map((p, i) => <ListRow key={p.id} icon={p.icon} title={p.title} last={i === PARTS.length - 1} onPress={() => router.push({ pathname: '/details', params: { part: p.id } })} />)}
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="gift" title="Bring a friend" note="Earn a bonus when they start driving" onPress={() => router.push('/refer')} />
        <ListRow icon="help" title="Help" onPress={() => router.push('/help')} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}><ListRow icon="logout" title="Log out" danger onPress={leave} /><ListRow icon="trash" title="Delete my account" danger last onPress={remove} /></Card>
    </Screen>
  );
}
