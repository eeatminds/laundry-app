import { Badge, Card, Empty, LaundryTag, Load, money, Row, Screen, T, useApi } from '@laundry/shared';

export default function Trips() {
  const list = useApi<any[]>('/driver/trips');
  return (
    <Screen title="Past trips" tabs onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? rows.map((t: any) => (
        <Card key={t.id}>
          <Row between><LaundryTag code={t.code} /><T v="strong">{money(t.fare + t.bonus)}</T></Row>
          <T v="strong" style={{ marginTop: 8 }}>{t.leg === 'pickup' ? `${t.from.area} to ${t.to.name}` : `${t.from.name} to ${t.to.area}`}</T>
          <Row between style={{ marginTop: 6 }}><T v="small">{t.when} · {t.km} km</T><Badge text={t.leg === 'pickup' ? 'Pickup' : 'Delivery'} tone="blue" /></Row>
        </Card>
      )) : <Empty icon="bike" art="rider" title="No trips yet" text="Finished trips and what they paid show up here." />}</Load>
    </Screen>
  );
}
