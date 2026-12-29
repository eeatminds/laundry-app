import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { ApiError, Badge, Btn, C, call, Card, Chip, directions, Field, Icon, LaundryTag, Load, money, Notice, PhotoField, plural, post, Row, Screen, Sheet, Stepper, T, Toggle, Upload, useAction, useApi, useAsk } from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { Sos } from '../../sos';

const REASONS = ['Vehicle problem', 'Too far', 'Customer not reachable', 'Shop is closed', 'Emergency'];

// A browser cannot keep the screen on reliably, a phone can.
const useScreenOn = Platform.OS === 'web' ? () => {} : useKeepAwake;

export default function Trip() {
  useScreenOn();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useApi(`/driver/trips/${id}`, { poll: 10000 });
  const { reload } = useDriver();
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

  return (
    <Screen title={t ? (t.leg === 'pickup' ? 'Pickup' : 'Delivery') : 'Trip'} back right={<Sos />} onRefresh={trip.reload}>
      <Load of={trip}>{() => {
        if (t.status === 'completed') {
          return (
            <Card style={{ alignItems: 'center', paddingVertical: 36, gap: 10 }}>
              <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.leafSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={44} color={C.leaf} weight={2.4} /></View>
              <T v="title">Trip done</T>
              <T v="display" color={C.leaf}>+{money(t.fare + t.bonus)}</T>
              <T v="small" center>{t.bonus ? `Includes ${money(t.bonus)} peak bonus. ` : ''}{t.leg === 'delivery' && t.tip ? 'Your share of the tip is in earnings.' : ''}</T>
              <Btn title="Back to home" onPress={() => router.dismissTo('/')} style={{ alignSelf: 'stretch', marginTop: 10 }} />
            </Card>
          );
        }
        const going = t.status === 'collected' ? t.to : t.from;
        const step = t.status === 'assigned' ? 1 : t.status === 'arrived' ? 2 : 3;
        return (
          <>
            <Row between style={{ marginBottom: 12 }}><LaundryTag code={t.code} big />{t.express ? <Badge text="Express" tone="amber" /> : null}<T v="strong">{money(t.fare + t.bonus)}</T></Row>
            <Row gap={6} style={{ marginBottom: 14 }}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= step ? C.marigold : C.line }} />)}</Row>
            <Card>
              <T v="small">{step === 1 ? 'Go to' : step === 2 ? 'Collect from' : 'Take it to'} {going.kind === 'shop' ? 'the shop' : 'the customer'}</T>
              <T v="title">{going.name}</T>
              <T>{going.address}</T>
              {going.landmark ? <T v="small">Landmark: {going.landmark}</T> : null}
              <Row style={{ marginTop: 14 }}>
                <Btn title="Directions" icon="nav" small onPress={() => directions(going)} style={{ flex: 1.4 }} />
                <Btn title="Call" icon="phone" small kind="soft" onPress={() => call(going.phone)} style={{ flex: 1 }} />
                <Btn title="Chat" icon="chat" small kind="soft" onPress={() => router.push(`/chat/${t.orderId}/${going.kind === 'shop' ? 'shopdriver' : 'driver'}`)} style={{ flex: 1 }} />
              </Row>
            </Card>

            {step === 1 ? <Btn title="I have reached" onPress={() => act('arrived')} loading={busy === 'arrived'} /> : null}
            {step === 2 ? (
              <Card>
                <T v="head" style={{ marginBottom: 10 }}>Take the bags</T>
                <Row between style={{ marginBottom: 14 }}><View><T v="strong">Number of bags</T>{t.leg === 'delivery' ? <T v="small">The shop packed {plural(t.bags, 'bag')}</T> : <T v="small">Count them with the customer</T>}</View><Stepper value={bags} min={1} onChange={setBags} /></Row>
                <PhotoField label="Photo of the bags (optional)" kind="order" value={photo} onChange={setPhoto} />
                <Field label={`4-digit code from ${t.from.kind === 'shop' ? 'the shop' : 'the customer'}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} hint="They see it in their app." />
                <Btn title="I have the bags" onPress={collect} loading={busy === 'collect'} disabled={code.length !== 4} />
              </Card>
            ) : null}
            {step === 3 ? (
              <Card>
                <T v="head" style={{ marginBottom: 10 }}>Hand over {plural(t.bags, 'bag')}</T>
                {t.cashDue ? <View style={{ backgroundColor: C.marigoldSoft, borderRadius: 14, padding: 14, marginBottom: 14 }}><T v="small" color={C.marigoldInk}>Collect cash</T><T v="display">{money(t.cashDue)}</T><Toggle label="I have the cash" on={cash} onChange={setCash} /></View> : t.leg === 'delivery' ? <Notice tone="green" icon="check" text="Already paid. Do not take cash." /> : null}
                <Field label={`4-digit code from ${t.to.kind === 'shop' ? 'the shop' : 'the customer'}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} hint={t.to.kind === 'shop' ? 'The shop sees it on the order.' : 'Ask for it only after you give the bags.'} />
                <Btn title="Finish trip" onPress={() => act('complete', { code, cashCollected: cash })} loading={busy === 'complete'} disabled={code.length !== 4 || (Boolean(t.cashDue) && !cash)} />
              </Card>
            ) : null}
            {step < 3 ? <Btn title="I cannot do this trip" kind="ghost" onPress={() => setGiveUp(true)} style={{ marginTop: 6 }} /> : null}
            <Btn title="Report a problem" kind="ghost" icon="help" onPress={() => router.push({ pathname: '/help', params: { orderId: t.orderId, code: t.code } })} />
            <Sheet open={giveUp} onClose={() => setGiveUp(false)} title="Why not?">
              <T v="small" style={{ marginBottom: 12 }}>We will send another driver.</T>
              <Row gap={8} style={{ flexWrap: 'wrap' }}>{REASONS.map((r) => <Chip key={r} title={r} onPress={() => { setGiveUp(false); release(r); }} />)}</Row>
            </Sheet>
          </>
        );
      }}</Load>
    </Screen>
  );
}
