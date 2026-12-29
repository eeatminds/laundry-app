import { router } from 'expo-router';
import { Badge, Btn, Card, del, Empty, patch, Row, Screen, T, useAction, useAsk } from '@laundry/shared';
import { useApp } from '../state';

export default function Addresses() {
  const { addresses, setAddresses } = useApp();
  const { run } = useAction();
  const ask = useAsk();
  return (
    <Screen title="Addresses" back footer={<Btn title="Add an address" icon="plus" onPress={() => router.push('/address-edit')} />}>
      {addresses?.length ? addresses.map((a) => (
        <Card key={a.id}>
          <Row between><T v="head">{a.label}</T>{a.isDefault ? <Badge text="Main" tone="blue" /> : null}</Row>
          <T>{a.house}, {a.area}</T>
          {a.landmark ? <T v="small">Landmark: {a.landmark}</T> : null}
          <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
            <Btn title="Edit" small kind="soft" onPress={() => router.push({ pathname: '/address-edit', params: { id: a.id } })} />
            {!a.isDefault ? <Btn title="Make main" small kind="soft" onPress={() => run(async () => setAddresses(await patch(`/addresses/${a.id}`, { isDefault: true })))} /> : null}
            <Btn title="Delete" small kind="ghost" onPress={() => run(async () => { if (await ask({ title: `Delete ${a.label}?`, yes: 'Delete', danger: true })) setAddresses(await del(`/addresses/${a.id}`)); })} />
          </Row>
        </Card>
      )) : <Empty icon="pin" title="No addresses yet" text="Add the place where drivers should pick up your clothes." />}
    </Screen>
  );
}
