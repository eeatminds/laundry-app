import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Btn, C, Card, Icon, LaundryTag, money, post, Row, Screen, T, useAction, useSession, whereAmI } from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { Sos } from '../../sos';

const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const nextStep = (t: any) => (t.status === 'collected' ? `Go to ${t.to.kind === 'shop' ? t.to.name : t.to.area}` : t.status === 'arrived' ? `Collect from ${t.from.name}` : `Go to ${t.from.kind === 'shop' ? t.from.name : t.from.area}`);

export default function Home() {
  const inset = useSafeAreaInsets();
  const { home, reload } = useDriver();
  const { me, config } = useSession();
  const { busy, run } = useAction();
  const d = home.driver;
  const flip = () => run(async () => {
    if (d.online) await post('/driver/online', { on: false });
    else {
      // The demo can be tried from any city or without location.
      const here = config?.demo ? await whereAmI().catch(() => config.demoPoint) : await whereAmI();
      await post('/driver/online', { on: true, ...here });
    }
    await reload();
  });
  const goals = home.targets as { trips: number; bonus: number }[];
  const last = goals[goals.length - 1]?.trips || 1;
  const full = home.cash.limit && home.cash.inHand >= home.cash.limit * 0.8;
  return (
    <Screen pad={false} tabs onRefresh={reload}>
      <View style={{ backgroundColor: C.ink, paddingTop: inset.top + 14, paddingHorizontal: 16, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <Row between>
          <Sos />
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={25} color={me?.unread ? C.marigold : '#fff'} /></Pressable>
        </Row>
        <T v="display" color="#fff" style={{ marginTop: 16 }}>{d.online ? (home.trips.length ? 'On a trip' : 'Looking for trips') : 'You are offline'}</T>
        <T color="#C6CCE4" style={{ marginTop: 4, marginBottom: 16 }}>{d.online ? 'Keep the app open so you do not miss a trip.' : 'Go online to get pickups and deliveries near you.'}</T>
        <Btn title={d.online ? 'Go offline' : 'Go online'} kind={d.online ? 'soft' : 'gold'} onPress={flip} loading={Boolean(busy)} />
      </View>
      <View style={{ padding: 16 }}>
        {home.trips.map((t: any) => (
          <Card key={t.id} onPress={() => router.push(`/trip/${t.id}`)} label={`Open trip ${t.code}`} style={{ borderWidth: 2, borderColor: C.marigold }}>
            <Row between><LaundryTag code={t.code} /><Badge text={t.leg === 'pickup' ? 'Pickup' : 'Delivery'} tone="blue" /></Row>
            <T v="head" style={{ marginTop: 10 }}>{nextStep(t)}</T>
            <Row between style={{ marginTop: 4 }}><T v="small">{t.express ? 'Express · ' : ''}{t.km} km</T><Icon name="next" size={18} color={C.mute} /></Row>
          </Card>
        ))}
        <Card>
          <Row gap={0}>
            <View style={{ flex: 1 }}><T v="small">Earned today</T><T v="display">{money(home.today.earned)}</T></View>
            <View style={{ flex: 1 }}><T v="small">Trips today</T><T v="display">{home.today.trips}</T></View>
          </Row>
          {goals.length ? (
            <View style={{ marginTop: 16 }}>
              <T v="strong">Daily targets</T>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: C.mist, marginVertical: 10, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, (home.today.trips / last) * 100)}%`, height: 10, backgroundColor: C.leaf }} /></View>
              {goals.map((g) => { const done = home.today.trips >= g.trips; return <Row key={g.trips} between style={{ paddingVertical: 3 }}><T v="small" color={done ? C.leaf : undefined}>{g.trips} trips{done ? ', done' : `, ${g.trips - home.today.trips} to go`}</T><T v="strong" color={done ? C.leaf : undefined}>+{money(g.bonus)}</T></Row>; })}
            </View>
          ) : null}
        </Card>
        {home.peak.bonus ? <Card style={{ backgroundColor: home.peak.now ? C.marigoldSoft : C.paper }}><Row gap={12}><Icon name="bolt" color={home.peak.now ? C.marigoldInk : C.mute} /><View style={{ flex: 1 }}><T v="strong">{home.peak.now ? 'Peak hours now' : 'Peak hours'}</T><T v="small">{clock(home.peak.from)} to {clock(home.peak.to)}: {money(home.peak.bonus)} extra per trip</T></View></Row></Card> : null}
        <Card onPress={() => router.navigate('/earnings')} label="Cash in hand">
          <Row between><View style={{ flex: 1 }}><T v="strong">Cash in hand: {money(home.cash.inHand)}</T><T v="small" color={full ? C.rose : undefined}>{full ? 'Close to the limit. Deposit it to keep getting cash orders.' : `Limit ${money(home.cash.limit)}`}</T></View><Icon name="next" size={18} color={C.mute} /></Row>
        </Card>
        {d.online && !home.trips.length ? <T v="small" center>A new trip opens here on its own.</T> : null}
      </View>
    </Screen>
  );
}
