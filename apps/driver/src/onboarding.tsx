// Sign-up for a new driver: five short steps, then wait for approval.

import { useState } from 'react';
import { View } from 'react-native';
import { Art, Btn, C, Card, Icon, ListRow, money, Notice, post, Row, Screen, T, useAction, useSession } from '@laundry/shared';
import { DetailsForm, Part, partDone, PARTS } from './details';
import { useDriver } from './driver-state';

export function Onboarding() {
  const { home, reload } = useDriver();
  const { me, config, logout } = useSession();
  const { busy, run } = useAction();
  const [part, setPart] = useState<Part | null>(null);
  const d = home.driver;
  const first = PARTS.find((p) => !partDone(d, p.id));

  if (d.status === 'pending' || d.status === 'suspended') {
    const wait = d.status === 'pending';
    return (
      <Screen title={wait ? 'We are checking your details' : 'Your account is paused'} onRefresh={reload}>
        <Card style={{ alignItems: 'center', paddingVertical: 32, gap: 12 }}>
          {wait ? <Art name="medal" size={110} /> : <Icon name="help" size={56} color={C.rose} />}
          <T v="title" center>{wait ? 'Almost there' : 'You cannot take trips now'}</T>
          <T center color={C.mute}>{wait ? 'Our office is looking at your documents. This page changes by itself when you are approved.' : d.rejectReason || 'Please contact our office.'}</T>
        </Card>
        {config?.supportPhone ? <T v="small" center>Support: {config.supportPhone}</T> : null}
        <Btn title="Log out" kind="ghost" onPress={logout} />
      </Screen>
    );
  }
  if (part) {
    const i = PARTS.findIndex((p) => p.id === part);
    return (
      <Screen title={PARTS[i].title}>
        <Row gap={6} style={{ marginBottom: 16 }}>{PARTS.map((p, n) => <View key={p.id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= i ? C.neel : C.line }} />)}</Row>
        <DetailsForm key={part} part={part} button={i < PARTS.length - 1 ? 'Save and go on' : 'Save'} onSaved={() => setPart(PARTS.slice(i + 1).find((p) => !partDone(home.driver, p.id))?.id || null)} />
        <Btn title="Back to the list" kind="ghost" onPress={() => setPart(null)} />
      </Screen>
    );
  }
  return (
    <Screen title={`Hello ${me?.name?.split(' ')[0] || ''}`}>
      <Card style={{ backgroundColor: C.ink, paddingVertical: 22 }}>
        <Art name="rider" size={132} width={165} style={{ marginBottom: 12 }} />
        <T v="display" color={C.marigold}>Start earning</T>
        <T color="#C6CCE4" style={{ marginTop: 8 }}>Fill in five short steps. You keep the full trip fare and all tips.</T>
        {config?.driverReferral ? <T v="small" color="#C6CCE4" style={{ marginTop: 8 }}>Bring a friend later and earn {money(config.driverReferral.bonus)}.</T> : null}
      </Card>
      {d.status === 'rejected' ? <Notice tone="red" icon="help" text={`Please fix this and send again: ${d.rejectReason}`} /> : null}
      <Card style={{ paddingVertical: 4 }}>
        {PARTS.map((p, i) => <ListRow key={p.id} icon={p.icon} title={p.title} note={partDone(d, p.id) ? 'Done' : 'To do'} last={i === PARTS.length - 1} right={partDone(d, p.id) ? <Icon name="check" color={C.leaf} weight={2.6} /> : undefined} onPress={() => setPart(p.id)} />)}
      </Card>
      {first ? <Btn title={first.id === 'you' ? 'Start' : `Next: ${first.title.toLowerCase()}`} onPress={() => setPart(first.id)} /> : <Btn title="Send for approval" loading={Boolean(busy)} onPress={() => run(async () => { await post('/driver/submit'); await reload(); })} />}
      <Btn title="Log out" kind="ghost" onPress={logout} />
    </Screen>
  );
}
