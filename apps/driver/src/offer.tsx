// A new trip slides up over any screen, with the time left to answer.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Btn, C, Icon, MAX_WIDTH, money, plural, post, Row, T, useAction } from '@laundry/shared';
import { useDriver } from './driver-state';

export function OfferSheet() {
  const { home, reload } = useDriver();
  const inset = useSafeAreaInsets();
  const { busy, run } = useAction();
  const o = home?.offer;
  const [left, setLeft] = useState(0);
  const [gone, setGone] = useState(0);
  useEffect(() => { if (o) setLeft(o.secondsLeft); }, [o?.id, o?.secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!o) return;
    const t = setInterval(() => setLeft((n) => { if (n <= 1) { reload(); return 0; } return n - 1; }), 1000);
    return () => clearInterval(t);
  }, [o?.id, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const [full, setFull] = useState(1);
  useEffect(() => { if (o) setFull(Math.max(1, o.secondsLeft)); }, [o?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (yes: boolean) => run(async () => {
    try {
      await post(`/driver/trips/${o.id}/${yes ? 'accept' : 'decline'}`);
      setGone(o.id);
      if (yes) router.push(`/trip/${o.id}`);
    } finally { await reload(); }
  }, yes ? 'yes' : 'no');
  const open = Boolean(o) && left > 0 && gone !== o?.id;
  if (!o) return null;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => answer(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(19,26,58,0.6)' }}>
        <View style={[s.sheet, { paddingBottom: 20 + inset.bottom }]}>
          <View style={s.bar}><View style={{ width: `${Math.min(100, (left / full) * 100)}%`, height: 6, backgroundColor: C.marigold, borderRadius: 3 }} /></View>
          <Row between>
            <T v="strong" color="#C6CCE4">{o.leg === 'pickup' ? 'New pickup' : 'New delivery'}{o.express ? ' · Express' : ''}</T>
            <T v="strong" color={C.marigold}>{left}s left</T>
          </Row>
          <Row gap={12} style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <T v="display" color="#fff" style={{ fontSize: 48, lineHeight: 54 }}>{money(o.fare + o.bonus)}</T>
            {o.bonus ? <View style={{ marginBottom: 10 }}><Badge text={`includes ${money(o.bonus)} peak bonus`} tone="amber" /></View> : null}
          </Row>
          <View style={s.route}>
            <Stop icon={o.leg === 'pickup' ? 'home' : 'shop'} title={o.leg === 'pickup' ? o.from.area : o.from.name} note={o.leg === 'pickup' ? 'Collect from customer' : 'Collect from shop'} />
            <View style={{ width: 2, height: 18, backgroundColor: '#4A5486', marginLeft: 18, marginVertical: 4 }} />
            <Stop icon={o.leg === 'pickup' ? 'shop' : 'home'} title={o.leg === 'pickup' ? o.to.name : o.to.area} note={o.leg === 'pickup' ? 'Drop at shop' : 'Drop at customer'} />
          </View>
          <T color="#C6CCE4" style={{ marginVertical: 14 }}>
            {o.toStartKm != null ? `${o.toStartKm} km to the start, then ` : ''}{o.km} km{o.leg === 'delivery' && o.bags ? ` · ${plural(o.bags, 'bag')}` : ''}{o.cashDue ? ` · collect ${money(o.cashDue)} cash` : ''}
          </T>
          <Row><Btn title="Skip" kind="soft" onPress={() => answer(false)} loading={busy === 'no'} style={{ flex: 1 }} /><Btn title="Accept trip" kind="gold" onPress={() => answer(true)} loading={busy === 'yes'} style={{ flex: 2 }} /></Row>
        </View>
      </View>
    </Modal>
  );
}
const Stop = ({ icon, title, note }: { icon: string; title: string; note: string }) => (
  <Row gap={12}><View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#2A3363', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={C.marigold} size={21} /></View><View style={{ flex: 1 }}><T v="strong" color="#fff">{title}</T><T v="small" color="#C6CCE4">{note}</T></View></Row>
);
const s = StyleSheet.create({
  sheet: { width: '100%', maxWidth: MAX_WIDTH, backgroundColor: C.ink, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#2A3363', marginBottom: 16, overflow: 'hidden' },
  route: { marginTop: 14 },
});
