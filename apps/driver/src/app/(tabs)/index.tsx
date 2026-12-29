import { router } from 'expo-router';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art, Badge, Btn, C, Card, F, Icon, LaundryTag, money, post, Row, Screen, T, useAction, useLoop, useSession, whereAmI } from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { Sos } from '../../sos';

const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const nextStep = (t: any) => (t.status === 'collected' ? `Go to ${t.to.kind === 'shop' ? t.to.name : t.to.area}` : t.status === 'arrived' ? `Collect from ${t.from.name}` : `Go to ${t.from.kind === 'shop' ? t.from.name : t.from.area}`);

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
  const goal = goals.find((g) => home.today.trips < g.trips);
  const full = home.cash.limit && home.cash.inHand >= home.cash.limit * 0.8;
  const busyNow = home.trips.length > 0;
  return (
    <Screen pad={false} tabs dark onRefresh={reload}>
      <View style={{ backgroundColor: C.ink, paddingTop: inset.top + 12, paddingHorizontal: 16, paddingBottom: 74, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden' }}>
        <Row between>
          <Sos />
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={25} color={me?.unread ? C.marigold : '#fff'} /></Pressable>
        </Row>
        <View style={{ height: 138, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
          {d.online && !busyNow ? <Radar /> : null}
          <Art name="rider" size={116} width={145} style={{ opacity: d.online ? 1 : 0.45 }} />
        </View>
        <T v="display" center color="#fff" style={{ marginTop: 8 }}>{d.online ? (busyNow ? 'On a trip' : 'Looking for trips') : 'You are offline'}</T>
        <T center color="#C6CCE4" style={{ marginTop: 4, marginBottom: 16 }}>{d.online ? 'Your phone rings when a trip comes in.' : 'Go online to get pickups and deliveries near you.'}</T>
        <Btn title={d.online ? 'Go offline' : 'Go online'} kind={d.online ? 'night' : 'gold'} onPress={flip} loading={Boolean(busy)} style={d.online ? { alignSelf: 'center', paddingHorizontal: 30 } : { minHeight: 62, borderRadius: 18 }} />
      </View>
      <View style={{ padding: 16, marginTop: -62 }}>
        {home.trips.map((t: any) => (
          <Card key={t.id} onPress={() => router.push(`/trip/${t.id}`)} label={`Open trip ${t.code}`} style={{ borderWidth: 2, borderColor: C.marigold }}>
            <Row between><LaundryTag code={t.code} /><Badge text={t.leg === 'pickup' ? 'Pickup' : 'Delivery'} tone="blue" /></Row>
            <Row between style={{ marginTop: 10 }}><View style={{ flex: 1 }}><T v="head">{nextStep(t)}</T><T v="small">{t.express ? 'Express · ' : ''}{t.km} km</T></View><View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: C.marigold, alignItems: 'center', justifyContent: 'center' }}><Icon name="next" size={18} weight={2.8} /></View></Row>
          </Card>
        ))}
        <Card onPress={() => router.navigate('/earnings')} label="Open earnings" style={{ boxShadow: '0 4px 18px rgba(19,26,58,0.12)' }}>
          <Row gap={0}>
            <View style={{ flex: 1.2 }}><T v="small">Earned today</T><T v="display" style={{ fontSize: 34, lineHeight: 40 }}>{money(home.today.earned)}</T></View>
            <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: C.line, paddingLeft: 16 }}><T v="small">Trips today</T><T v="display" style={{ fontSize: 34, lineHeight: 40 }}>{home.today.trips}</T></View>
          </Row>
          {goals.length ? (
            <View style={{ marginTop: 14 }}>
              <T v="strong" color={goal ? C.ink : C.leaf}>{goal ? `${goal.trips - home.today.trips} more ${goal.trips - home.today.trips === 1 ? 'trip' : 'trips'} for ${money(goal.bonus)} extra` : 'All daily targets reached'}</T>
              <Row gap={6} style={{ marginTop: 10, alignItems: 'flex-start' }}>
                {goals.map((g, i) => {
                  const before = goals[i - 1]?.trips || 0;
                  const part = Math.max(0, Math.min(1, (home.today.trips - before) / (g.trips - before)));
                  return <View key={g.trips} style={{ flex: 1 }}><View style={{ height: 9, borderRadius: 5, backgroundColor: '#E1E6F4', overflow: 'hidden' }}><View style={{ width: `${part * 100}%`, height: 9, backgroundColor: C.leaf }} /></View><T v="small" color={part === 1 ? C.leaf : undefined} style={{ marginTop: 4, fontSize: 13, fontFamily: F.medium }}>{g.trips} trips +{money(g.bonus)}</T></View>;
                })}
              </Row>
            </View>
          ) : null}
        </Card>
        <Row style={{ marginBottom: 12 }}>
          <Quick art="calendar" bg={home.peak.now ? '#FFE3A3' : C.paper} title={home.peak.now ? 'Peak hours now' : 'Peak hours'} note={home.peak.bonus ? `+${money(home.peak.bonus)} a trip, ${clock(home.peak.from)} to ${clock(home.peak.to)}` : 'None today'} onPress={() => router.navigate('/earnings')} />
          <Quick art="bag" bg={C.paper} title="Busy places" note="See where trips start" onPress={() => router.push('/busy')} />
        </Row>
        <Card onPress={() => router.navigate('/earnings')} label="Cash in hand">
          <Row between gap={12}><Art name="wallet" size={44} /><View style={{ flex: 1 }}><T v="strong">Cash in hand: {money(home.cash.inHand)}</T><T v="small" color={full ? C.rose : undefined}>{full ? 'Close to the limit. Deposit it to keep getting cash orders.' : `Limit ${money(home.cash.limit)}`}</T></View><Icon name="next" size={18} color={C.mute} /></Row>
        </Card>
        <Pressable accessibilityRole="button" accessibilityLabel="Bring a friend" onPress={() => router.push('/refer')} style={{ backgroundColor: C.leaf, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Art name="gift" size={54} /><View style={{ flex: 1 }}><T v="head" color="#fff">Bring a friend</T><T v="small" color="#D9F3E8">Earn {config?.driverReferral ? money(config.driverReferral.bonus) : 'a bonus'} when they start driving</T></View><Icon name="next" size={17} color="#fff" weight={2.4} />
        </Pressable>
      </View>
    </Screen>
  );
}
const Quick = ({ art, title, note, bg, onPress }: { art: string; title: string; note: string; bg: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flex: 1, alignSelf: 'stretch', backgroundColor: bg, borderRadius: 20, padding: 14, opacity: pressed ? 0.8 : 1 })}><Art name={art} size={44} /><T v="strong" style={{ marginTop: 8, fontFamily: F.bold }}>{title}</T><T v="small">{note}</T></Pressable>
);
/** Rings going out while the app looks for a trip. */
function Radar() {
  const v = useLoop(2400);
  const ring = (from: number) => {
    const at = Animated.modulo(Animated.add(v, from), 1);
    return <Animated.View key={from} style={{ position: 'absolute', width: 230, height: 230, borderRadius: 115, borderWidth: 2, borderColor: C.marigold, opacity: at.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.15] }) }] }} />;
  };
  return <>{[0, 0.33, 0.66].map(ring)}</>;
}
