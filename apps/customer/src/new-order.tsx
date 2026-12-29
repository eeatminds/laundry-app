// The screen that rings when an order comes in. It covers everything until the shop answers.

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, Badge, Bob, Art, Btn, C, F, Icon, ItemPicture, money, post, qty, Radio, Row, T, useAction, useApi, useLoop, useRing, useToast } from '@laundry/shared';

const PREF: Record<string, string> = { starch: 'Starch on cottons', separateWhites: 'Whites separately', softener: 'Fabric softener', hang: 'Return on hangers', noFragrance: 'No fragrance' };

export function NewOrder() {
  const inset = useSafeAreaInsets();
  const list = useApi<any[]>('/partner/waiting', { poll: 8000 });
  const [later, setLater] = useState<number[]>([]);
  const [partner, setPartner] = useState<Record<number, number>>({});
  const { busy, run } = useAction();
  const toast = useToast();
  const pulse = useLoop(900, { back: true });
  const open = (list.data || []).filter((o) => !later.includes(o.id));
  const o = open[0];
  useRing(Boolean(o));
  const left = useLeft(o);
  if (!o) return null;
  const give = partner[o.id] || 0;
  const hide = () => setLater((l) => [...l, o.id]);
  const accept = () => run(async () => {
    await post(`/partner/order/${o.id}/accept`, give ? { partnerId: give } : {});
    await list.reload();
    toast(give ? `Accepted. ${o.partners.find((p: any) => p.id === give).name} will wash it.` : 'Accepted. We will send a driver.');
  });
  const notes = [...Object.keys(PREF).filter((k) => o.prefs[k]).map((k) => PREF[k]), o.note && `“${o.note}”`].filter(Boolean);
  const share = o.waitMs ? left / o.waitMs : 0;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, backgroundColor: C.ink, zIndex: 20 }}>
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 14, paddingHorizontal: 18, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <Row between>
          <T v="strong" color="#C6CCE4" lines={1} style={{ flex: 1 }}>{o.shopName}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Answer later" hitSlop={10} onPress={hide}><T v="strong" color="#C6CCE4">Later</T></Pressable>
        </Row>
        <View style={{ alignItems: 'center', marginTop: 8 }}>
          <Animated.View style={{ position: 'absolute', top: -6, width: 156, height: 156, borderRadius: 78, backgroundColor: C.marigold, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.08] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.25] }) }] }} />
          <Bob by={7} ms={320}><Art name="bag" size={140} /></Bob>
        </View>
        <T v="display" center color="#fff" style={{ fontSize: 40, lineHeight: 44, marginTop: 8 }}>New order</T>
        <T center color={C.marigold} style={{ fontFamily: F.bold, fontSize: 19, marginTop: 2 }}>You earn {money(o.earning)}</T>
        <Appear style={{ backgroundColor: C.paper, borderRadius: 24, padding: 18, marginTop: 20 }}>
          <Row between><View style={{ flex: 1 }}><T v="head">{o.customer.name}, {o.customer.area}</T><T v="small">Pickup: {o.pickupLabel}</T></View>{o.express ? <Badge text="Express" tone="amber" /> : null}</Row>
          {o.items.map((i: any) => <Row key={i.serviceId} gap={12} style={{ paddingTop: 12 }}><ItemPicture item={i} size={46} /><T v="strong" style={{ flex: 1 }}>{i.name}</T><T v="head">{qty(i.qty, i.unit)}</T></Row>)}
          {notes.length ? <View style={{ marginTop: 14, backgroundColor: C.marigoldSoft, borderRadius: 13, padding: 12 }}><T v="small" color={C.marigoldInk} style={{ fontFamily: F.semi }}>{notes.join(', ')}</T></View> : null}
          <Row style={{ marginTop: 14 }} gap={7}><Icon name="clock" size={17} color={C.mute} /><T v="small" style={{ flex: 1 }}>Return: {o.returnLabel}</T></Row>
        </Appear>
        {o.partners.length ? (
          <View style={{ backgroundColor: C.paper, borderRadius: 24, padding: 16, paddingBottom: 6, marginTop: 12 }}>
            <T v="head" style={{ marginBottom: 10 }}>Who washes it?</T>
            <Radio on={!give} title="We do it here" note={`You keep ${money(o.earning)}`} onPress={() => setPartner({ ...partner, [o.id]: 0 })} />
            {o.partners.map((p: any) => <Radio key={p.id} on={give === p.id} title={p.name} note={`They get ${money(p.gets)}, you keep ${money(o.earning - p.gets)}`} onPress={() => setPartner({ ...partner, [o.id]: p.id })} />)}
          </View>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 18 + inset.bottom }}>
        <Row between style={{ marginBottom: 8 }}><T v="small" color="#C6CCE4">Answer within {Math.floor(left / 60000)}:{String(Math.floor(left / 1000) % 60).padStart(2, '0')}</T>{open.length > 1 ? <T v="small" color={C.marigold} style={{ fontFamily: F.bold }}>{open.length - 1} more waiting</T> : null}</Row>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 14 }}><View style={{ height: 6, borderRadius: 3, width: `${share * 100}%`, backgroundColor: share < 0.25 ? '#FF7A90' : C.marigold }} /></View>
        <Btn title="Accept order" kind="gold" onPress={accept} loading={Boolean(busy)} style={{ minHeight: 60 }} />
        <Btn title="Cannot take it" kind="night" onPress={() => { hide(); router.push({ pathname: '/partner/order/[id]', params: { id: o.id, reject: '1' } }); }} style={{ marginTop: 10 }} />
      </View>
    </View>
  );
}

/** Counts down between two answers from the server, without trusting the phone's own clock. */
function useLeft(o?: any) {
  const [ms, setMs] = useState(0);
  const until = useRef(0);
  useEffect(() => {
    if (!o) return;
    until.current = Date.now() + o.leftMs;
    const go = () => setMs(Math.max(0, until.current - Date.now()));
    go();
    const t = setInterval(go, 1000);
    return () => clearInterval(t);
  }, [o]);
  return ms;
}
