import { router } from 'expo-router';
import { View } from 'react-native';
import { Art, Badge, Btn, C, Card, del, Empty, Load, Notice, patch, Row, Screen, T, Toggle, useAction, useApi, useAsk, useToast } from '@laundry/shared';

export default function Repeat() {
  const list = useApi<any[]>('/schedules');
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const change = (id: number, body: any, done: string) => run(async () => { list.setData(await patch(`/schedules/${id}`, body)); toast(done); }, `${id}${Object.keys(body)[0]}`);
  return (
    <Screen title="Repeat pickups" back="/account" onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? rows.map((x: any) => (
        <Card key={x.id}>
          <Row gap={13}><Art name="calendar" size={50} /><View style={{ flex: 1 }}><T v="head">{x.shop.name}</T><T v="small">{x.every} from {x.address}</T></View>{x.active ? null : <Badge text="Paused" />}</Row>
          <T style={{ marginTop: 11 }}>{x.items.join(' · ')}</T>
          {x.lastNote ? <View style={{ marginTop: 12, marginBottom: -14 }}><Notice tone="amber" icon="clock" text={x.lastNote} /></View> : null}
          {x.active ? <Row between style={{ backgroundColor: C.mist, borderRadius: 14, padding: 12, marginTop: 13 }}><View style={{ flex: 1 }}><T v="small">Next pickup</T><T v="strong">{x.nextLabel}</T></View><Btn title="Skip this one" small kind="soft" loading={busy === `${x.id}skip`} onPress={() => change(x.id, { skip: true }, 'Skipped')} /></Row> : null}
          <View style={{ marginTop: 6 }}><Toggle label="Book by itself" hint="One day before, so you can still cancel" on={x.active} onChange={(on) => change(x.id, { active: on }, on ? 'On again' : 'Paused')} /></View>
          <Btn title="Remove" small kind="ghost" icon="trash" onPress={() => run(async () => { if (await ask({ title: 'Stop this repeat pickup?', body: 'Orders already booked stay.', yes: 'Remove', danger: true })) list.setData(await del(`/schedules/${x.id}`)); })} style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 0 }} />
        </Card>
      )) : <Empty icon="repeat" art="calendar" title="Laundry that books itself" text="Choose “Every week” or “Every 2 weeks” when you book. Then it shows here." action="Find a shop" onAction={() => router.dismissTo('/')} />}</Load>
    </Screen>
  );
}
