import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import {
  ApiError, Art, Badge, Bob, Btn, C, call, Card, Chip, directions, DOOR_LABEL, F, Field, Icon, LaundryTag, Load, MapBox, money, Notice, PhotoField, plural, post, Row, Screen, Sheet, Skeleton, SlideBtn, Stepper, T,
  Toggle, Upload, useAction, useApi, useAsk,
} from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { Sos } from '../../sos';

const REASONS = ['Vehicle problem', 'Too far', 'Customer not reachable', 'Shop is closed', 'Emergency'];
const CODE = { fontFamily: F.display, fontSize: 34, letterSpacing: 14, textAlign: 'center' as const, minHeight: 66 };

// A browser cannot keep the screen on reliably, a phone can.
const useScreenOn = Platform.OS === 'web' ? () => {} : useKeepAwake;

export default function Trip() {
  useScreenOn();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useApi(`/driver/trips/${id}`, { poll: 10000 });
  const { home, reload } = useDriver();
  const { busy, run } = useAction();
  const ask = useAsk();
  const [code, setCode] = useState('');
  const [bags, setBags] = useState(1);
  const [photo, setPhoto] = useState<Upload>(null);
  const [cash, setCash] = useState(false);
  const [giveUp, setGiveUp] = useState(false);
  const t = trip.data;

  const act = (path: string, body: any = {}) => run(async () => {
    await post(`/driver/trips/${id}/${path}`, body);
    setCode(''); setPhoto(null); setCash(false);
    await Promise.all([trip.reload(), reload()]);
  }, path);
  const collect = () => run(async () => {
    const body: any = { code, bags, photo: photo?.id };
    try { await post(`/driver/trips/${id}/collect`, body); } catch (e) {
      if ((e as ApiError).code !== 'bags') throw e;
      if (!(await ask({ title: 'Bags do not match', body: `${(e as Error).message} Continue with ${plural(bags, 'bag')}?`, yes: 'Continue' }))) return;
      await post(`/driver/trips/${id}/collect`, { ...body, bagsConfirmed: true });
    }
    setCode(''); setPhoto(null);
    await Promise.all([trip.reload(), reload()]);
  }, 'collect');
  const release = (reason: string) => run(async () => {
    await post(`/driver/trips/${id}/release`, { reason });
    await reload();
    router.dismissTo('/');
  }, 'release');

  const step = !t || t.status === 'completed' ? 0 : t.status === 'assigned' ? 1 : t.status === 'arrived' ? 2 : 3;
  // One big action per step, always at the same place under the thumb.
  const footer = step === 1 ? <SlideBtn title="I have reached" tone="blue" onDone={() => act('arrived')} loading={busy === 'arrived'} />
    : step === 2 ? <SlideBtn title="I have the bags" onDone={collect} loading={busy === 'collect'} disabled={code.length !== 4} />
      : step === 3 ? <SlideBtn title="Finish trip" onDone={() => act('complete', { code, cashCollected: cash })} loading={busy === 'complete'} disabled={code.length !== 4 || (Boolean(t.cashDue) && !cash)} /> : undefined;

  if (t?.status === 'completed') {
    const more = home?.trips?.find((x: any) => x.id !== t.id);
    return (
      <Screen pad={false} bg={C.leaf} dark scroll={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 }}>
          <Bob><Art name="medal" size={150} /></Bob>
          <T v="title" color="#fff">Trip done</T>
          <T v="display" color="#fff" style={{ fontSize: 64, lineHeight: 72 }}>+{money(t.fare + t.bonus)}</T>
          <T center color="#D9F3E8">{t.bonus ? `Includes ${money(t.bonus)} peak bonus. ` : ''}{t.leg === 'delivery' && t.tip ? 'Your share of the tip is in earnings.' : ''}</T>
          {more ? <Btn title="Open next trip" kind="gold" onPress={() => router.replace(`/trip/${more.id}`)} style={{ alignSelf: 'stretch', marginTop: 24 }} /> : null}
          <Btn title="Back to home" kind={more ? 'soft' : 'gold'} onPress={() => router.dismissTo('/')} style={{ alignSelf: 'stretch', marginTop: more ? 4 : 24 }} />
        </View>
      </Screen>
    );
  }
  return (
    <Screen title={t ? (t.leg === 'pickup' ? 'Pickup' : 'Delivery') : 'Trip'} back right={<Sos />} onRefresh={trip.reload} footer={footer} pad={false}>
      <Load of={trip} wait={<Skeleton rows={3} height={170} style={{ padding: 16 }} />}>{() => {
        const going = t.status === 'collected' ? t.to : t.from;
        const map = [{ id: 'go', kind: going.kind === 'shop' ? 'shop' : 'home', lat: going.lat, lng: going.lng }, ...(t.at ? [{ id: 'me', kind: 'driver', ...t.at }] : [])] as any;
        return (
          <>
            {step === 2 ? null : <MapBox height={236} flat markers={map} />}
            <View style={{ padding: 16, marginTop: step === 2 ? 0 : -26, backgroundColor: C.mist, borderTopLeftRadius: 26, borderTopRightRadius: 26 }}>
            <Row between style={{ marginBottom: 12 }}><LaundryTag code={t.code} big />{t.express ? <Badge text="Express" tone="amber" /> : null}<T v="head">{money(t.fare + t.bonus)}</T></Row>
            <Row gap={6} style={{ marginBottom: 14 }}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= step ? C.marigold : C.line }} />)}</Row>
            <Card>
              <Row gap={14} style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <T v="small">{step === 1 ? 'Go to' : step === 2 ? 'Collect from' : 'Take it to'} {going.kind === 'shop' ? 'the shop' : 'the customer'}</T>
                  <T v="title">{going.name}</T>
                  <T>{going.address}</T>
                  {going.landmark ? <T v="small">Landmark: {going.landmark}</T> : null}
                </View>
                {step === 2 ? null : <Pressable accessibilityRole="button" accessibilityLabel="Directions" onPress={() => directions(going)} style={{ width: 62, height: 62, borderRadius: 20, backgroundColor: C.neel, alignItems: 'center', justifyContent: 'center' }}><Icon name="nav" size={28} color="#fff" weight={2.2} /></Pressable>}
              </Row>
              {going.door?.length ? <View style={{ marginTop: 12, backgroundColor: C.marigoldSoft, borderRadius: 13, padding: 12, gap: 5 }}>{going.door.map((x: string) => <Row key={x} gap={9}><Icon name="door" size={18} color={C.marigoldInk} /><T v="strong" color={C.marigoldInk}>{DOOR_LABEL[x]}</T></Row>)}</View> : null}
              <Row style={{ marginTop: 14 }}>
                <Btn title="Call" icon="phone" small kind="soft" onPress={() => call(going.phone)} style={{ flex: 1 }} />
                <Btn title="Chat" icon="chat" small kind="soft" onPress={() => router.push(`/chat/${t.orderId}/${going.kind === 'shop' ? 'shopdriver' : 'driver'}`)} style={{ flex: 1 }} />
              </Row>
            </Card>

            {step === 2 ? (
              <Card>
                <Field label={`4-digit code from ${t.from.kind === 'shop' ? 'the shop' : 'the customer'}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} placeholder="0000" hint="They see it in their app." style={CODE} />
                <Row between style={{ marginBottom: 14 }}><View style={{ flex: 1 }}><T v="strong">Number of bags</T>{t.leg === 'delivery' ? <T v="small">The shop packed {plural(t.bags, 'bag')}</T> : <T v="small">Count them with the customer</T>}</View><Stepper value={bags} min={1} onChange={setBags} /></Row>
                <PhotoField label="Photo of the bags (optional)" kind="order" value={photo} onChange={setPhoto} />
              </Card>
            ) : null}
            {step === 3 ? (
              <Card>
                <T v="head" style={{ marginBottom: 10 }}>Hand over {plural(t.bags, 'bag')}</T>
                {t.cashDue ? <View style={{ backgroundColor: C.marigoldSoft, borderRadius: 14, padding: 14, marginBottom: 14 }}><T v="small" color={C.marigoldInk}>Collect cash</T><T v="display" style={{ fontSize: 42, lineHeight: 48 }}>{money(t.cashDue)}</T><Toggle label="I have the cash" on={cash} onChange={setCash} /></View> : t.leg === 'delivery' ? <Notice tone="green" icon="check" text="Already paid. Do not take cash." /> : null}
                <Field label={`4-digit code from ${t.to.kind === 'shop' ? 'the shop' : 'the customer'}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} placeholder="0000" hint={t.to.kind === 'shop' ? 'The shop sees it on the order.' : 'Ask for it only after you give the bags.'} style={CODE} />
              </Card>
            ) : null}
            {step < 3 ? <Btn title="I cannot do this trip" kind="ghost" onPress={() => setGiveUp(true)} style={{ marginTop: 6 }} /> : null}
            <Btn title="Report a problem" kind="ghost" icon="help" onPress={() => router.push({ pathname: '/help', params: { orderId: t.orderId, code: t.code } })} />
            <Sheet open={giveUp} onClose={() => setGiveUp(false)} title="Why not?">
              <T v="small" style={{ marginBottom: 12 }}>We will send another driver.</T>
              <Row gap={8} style={{ flexWrap: 'wrap' }}>{REASONS.map((r) => <Chip key={r} title={r} onPress={() => { setGiveUp(false); release(r); }} />)}</Row>
            </Sheet>
            </View>
          </>
        );
      }}</Load>
    </Screen>
  );
}
