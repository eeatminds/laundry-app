// A new trip covers any screen and rings, with the time left to answer.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Badge, Btn, C, Icon, money, plural, post, Row, T, useAction, useLoop, useRing } from '@laundry/shared';
import { useDriver } from './driver-state';

export function OfferSheet() {
  const { home, reload } = useDriver();
  const inset = useSafeAreaInsets();
  const { busy, run } = useAction();
  const o = home?.offer;
  const [left, setLeft] = useState(0);
  const [gone, setGone] = useState(0);
  const [full, setFull] = useState(1);
  const pulse = useLoop(1000, { back: true });
  useEffect(() => { if (o) setLeft(o.secondsLeft); }, [o?.id, o?.secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!o) return;
    const t = setInterval(() => setLeft((n) => { if (n <= 1) { reload(); return 0; } return n - 1; }), 1000);
    return () => clearInterval(t);
  }, [o?.id, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (o) setFull(Math.max(1, o.secondsLeft)); }, [o?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (yes: boolean) => run(async () => {
    try {
      await post(`/driver/trips/${o.id}/${yes ? 'accept' : 'decline'}`);
      setGone(o.id);
      if (yes) router.push(`/trip/${o.id}`);
    } finally { await reload(); }
  }, yes ? 'yes' : 'no');
  const open = Boolean(o) && left > 0 && gone !== o?.id;
  useRing(open);
  if (!open) return null;
  const pickup = o.leg === 'pickup';
  const round = 2 * Math.PI * 62;
  return (
    <View accessibilityViewIsModal style={[s.page, { paddingTop: inset.top + 20, paddingBottom: 20 + inset.bottom }]}>
      <T v="strong" center color="#C6CCE4">{pickup ? 'New pickup' : 'New delivery'}{o.express ? ' · Express' : ''}</T>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 170 }}>
        <Animated.View style={{ position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: C.marigold, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0.06] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }] }} />
        <Svg width={140} height={140} viewBox="0 0 140 140">
          <Circle cx={70} cy={70} r={62} fill="#212B5C" stroke="#39447A" strokeWidth={9} />
          <Circle cx={70} cy={70} r={62} fill="none" stroke={C.marigold} strokeWidth={9} strokeLinecap="round" strokeDasharray={`${round}`} strokeDashoffset={round * (1 - Math.min(1, left / full))} transform="rotate(-90 70 70)" />
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center' }}><T v="display" color="#fff" style={{ fontSize: 42, lineHeight: 46 }}>{left}</T><T v="small" color="#C6CCE4">seconds</T></View>
      </View>
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <T v="display" color="#fff" style={{ fontSize: 60, lineHeight: 66 }}>{money(o.fare + o.bonus)}</T>
        {o.bonus ? <View><Badge text={`includes ${money(o.bonus)} peak bonus`} tone="amber" /></View> : null}
        <T color="#C6CCE4" center style={{ marginTop: 8 }}>
          {o.toStartKm != null ? `${o.toStartKm} km to the start, then ` : ''}{o.km} km{!pickup && o.bags ? ` · ${plural(o.bags, 'bag')}` : ''}
        </T>
        {o.cashDue ? <View style={{ marginTop: 8 }}><Badge text={`Collect ${money(o.cashDue)} cash`} tone="amber" /></View> : null}
      </View>
      <View style={s.route}>
        <Stop icon={pickup ? 'home' : 'shop'} title={pickup ? o.from.area : o.from.name} note={pickup ? 'Collect from customer' : 'Collect from shop'} />
        <View style={{ width: 2, height: 16, backgroundColor: '#4A5486', marginLeft: 20, marginVertical: 4 }} />
        <Stop icon={pickup ? 'shop' : 'home'} title={pickup ? o.to.name : o.to.area} note={pickup ? 'Drop at shop' : 'Drop at customer'} />
      </View>
      <Btn title="Accept trip" kind="gold" onPress={() => answer(true)} loading={busy === 'yes'} style={{ minHeight: 64, borderRadius: 18 }} />
      <Btn title="Skip" kind="night" onPress={() => answer(false)} loading={busy === 'no'} style={{ marginTop: 10 }} />
    </View>
  );
}
const Stop = ({ icon, title, note }: { icon: string; title: string; note: string }) => (
  <Row gap={12}><View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: '#39447A', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={C.marigold} size={22} /></View><View style={{ flex: 1 }}><T v="strong" color="#fff" lines={1}>{title}</T><T v="small" color="#C6CCE4">{note}</T></View></Row>
);
const s = StyleSheet.create({
  page: { position: 'absolute', inset: 0, zIndex: 20, backgroundColor: C.ink, paddingHorizontal: 20 },
  route: { backgroundColor: '#212B5C', borderRadius: 22, padding: 16, marginBottom: 18 },
});
