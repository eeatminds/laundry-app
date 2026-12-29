// First steps for a hotel or laundry: type and name, then a short checklist until approval.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, C, Card, Field, Icon, ListRow, Loading, Notice, post, Radio, Screen, T, useAction, useSession } from '@laundry/shared';
import { useApp } from './state';

/** For pages about one shop, when there is none: still loading, or this account has no shop (any more). */
export function NoShop() {
  const { shops } = useApp();
  return shops && !shops.length ? <Redirect href="/partner" /> : <Loading />;
}

export function SetupStart() {
  const { config } = useSession();
  const { setMode } = useApp();
  return (
    <Screen title="Your shop">
      <Card style={{ backgroundColor: C.neel, paddingVertical: 24 }}>
        <T v="display" color="#fff">Turn washing capacity into orders</T>
        <T color="#D8DEFF" style={{ marginTop: 10 }}>Set your own services and prices. Drivers collect from the customer and bring the clothes back.</T>
      </Card>
      <Card>
        {[['tag', 'You decide every price', 'By weight or by piece, and change it any time'], ['bike', 'No delivery staff needed', 'A driver is assigned for each pickup and return'], ['wallet', `Keep ${100 - (config?.commissionPct ?? 0)}% of the laundry charge`, `${config?.commissionPct ?? 0}% commission, paid out to your bank`]].map(([i, a, b], n) => <ListRow key={a} icon={i} title={a} note={b} last={n === 2} />)}
      </Card>
      <NewShop />
      <Btn title="I only want to book laundry" kind="ghost" onPress={() => { setMode('customer'); router.replace('/'); }} />
    </Screen>
  );
}

export function NewShop({ onDone }: { onDone?: () => void }) {
  const { reloadShops, pickShop } = useApp();
  const { busy, run } = useAction();
  const [kind, setKind] = useState('');
  const [name, setName] = useState('');
  const save = () => run(async () => {
    const s = await post('/partner', { kind, name });
    await reloadShops();
    pickShop(s.id);
    onDone?.();
  });
  return (
    <Card>
      <T v="head" style={{ marginBottom: 12 }}>What do you run?</T>
      <Radio on={kind === 'laundry'} title="Laundry or dry cleaner" onPress={() => setKind('laundry')} right={<Icon name="wash" color={C.neel} />} />
      <Radio on={kind === 'hotel'} title="Hotel with a laundry" onPress={() => setKind('hotel')} right={<Icon name="hotel" color={C.neel} />} />
      {kind ? <><Field label="Name customers will see" value={name} onChangeText={setName} maxLength={60} /><Btn title="Start" onPress={save} loading={Boolean(busy)} disabled={name.trim().length < 2} /></> : null}
    </Card>
  );
}

/** What is still open before the office can approve the shop. */
export function Checklist({ shop, hasServices }: { shop: any; hasServices: boolean }) {
  const { reloadShops } = useApp();
  const { busy, run } = useAction();
  const steps = [
    { done: Boolean(shop.address && shop.lat != null), title: 'Address and map pin', go: '/partner/edit?part=place' },
    { done: hasServices, title: 'Services and prices', go: '/partner/services' },
    { done: Boolean(shop.docId), title: 'Owner ID proof', go: '/partner/edit?part=docs' },
    { done: Boolean(shop.bankAccount && shop.bankIfsc && shop.bankName), title: 'Bank account', go: '/partner/edit?part=bank' },
  ];
  if (shop.status === 'pending') return <Notice tone="amber" icon="clock" text="We are checking your shop. You will get a message when it is approved, and then customers can see it." />;
  if (shop.status === 'suspended') return <Notice tone="red" icon="help" text={`Your shop is paused by our office. ${shop.rejectReason || ''}`} />;
  if (shop.status === 'approved') return null;
  const left = steps.filter((s) => !s.done).length;
  return (
    <Card>
      <T v="head">{shop.status === 'rejected' ? 'Please fix and send again' : left ? 'Finish these to go live' : 'All set'}</T>
      {shop.status === 'rejected' ? <T v="small" color={C.rose} style={{ marginTop: 4 }}>{shop.rejectReason}</T> : null}
      <View style={{ marginTop: 6 }}>
        {steps.map((s, i) => <ListRow key={s.title} title={s.title} note={s.done ? 'Done' : 'To do'} last={i === steps.length - 1} right={s.done ? <Icon name="check" color={C.leaf} weight={2.6} /> : undefined} onPress={() => router.push(s.go as any)} />)}
      </View>
      <Btn title="Send for approval" disabled={left > 0} loading={Boolean(busy)} onPress={() => run(async () => { await post(`/partner/${shop.id}/submit`); await reloadShops(); })} style={{ marginTop: 10 }} />
    </Card>
  );
}
