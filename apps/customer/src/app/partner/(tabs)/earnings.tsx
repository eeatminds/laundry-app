import { useState } from 'react';
import { View } from 'react-native';
import { Badge, C, Card, DayBars, Empty, Load, money, plural, qty, Row, Screen, Skeleton, T, useApi, WeekNav } from '@laundry/shared';
import { useApp } from '../../../state';

export default function Earnings() {
  const { shop } = useApp();
  const [back, setBack] = useState(0);
  const e = useApi(shop ? `/partner/${shop.id}/earnings?back=${back}` : null);
  return (
    <Screen title="Earnings" tabs onRefresh={e.reload}>
      <Load of={e} wait={<Skeleton rows={3} height={170} />}>{(d) => (
        <>
          <Card style={{ backgroundColor: C.leaf, padding: 20 }}><T color="#D9F3E8">Next payout</T><T v="display" color="#fff" style={{ fontSize: 46, lineHeight: 52 }}>{money(d.balance)}</T><T v="small" color="#D9F3E8">Sent to your bank account by our office. Commission is already taken off.</T></Card>
          <Card>
            <WeekNav title={d.title} back={back} onChange={setBack} />
            <T v="display" center style={{ fontSize: 34, lineHeight: 40, marginTop: 8 }}>{money(d.week)}</T>
            <DayBars days={d.days} value={(x) => x.amount} note={(x) => plural(x.orders, 'order')} />
          </Card>
          <Card>
            <T v="head" style={{ marginBottom: 8 }}>Last 30 days</T>
            <Row gap={0}><View style={{ flex: 1 }}><T v="title">{d.month.orders}</T><T v="small">orders</T></View><View style={{ flex: 1 }}><T v="title">{d.month.cancelled}</T><T v="small">cancelled</T></View></Row>
            {d.top.length ? <><T v="strong" style={{ marginTop: 16 }}>Best sellers</T>{d.top.map((t: any) => <Row key={`${t.name}-${t.unit}`} between style={{ paddingVertical: 8 }}><T style={{ flex: 1 }}>{t.name} <T v="small">{t.unit === 'kg' ? qty(t.qty, 'kg') : plural(t.qty, 'piece')}</T></T><T v="strong">{money(Math.round(t.amount))}</T></Row>)}</> : null}
          </Card>
          {d.payouts.length ? <Card><T v="head" style={{ marginBottom: 6 }}>Payouts</T>{d.payouts.map((p: any) => <Row key={p.id} between style={{ paddingVertical: 8 }}><View style={{ flex: 1 }}><T v="strong">{money(p.amount)}</T><T v="small">{p.when}{p.utr ? ` · UTR ${p.utr}` : ''}</T></View><Badge text={{ pending: 'On its way', paid: 'Paid', failed: 'Failed' }[p.status as string] || p.status} tone={p.status === 'paid' ? 'green' : p.status === 'failed' ? 'red' : 'amber'} /></Row>)}</Card> : null}
          <T v="head" style={{ marginVertical: 8 }}>Every entry</T>
          {d.ledger.length ? <Card style={{ paddingVertical: 4 }}>{d.ledger.map((x: any, i: number) => <Row key={x.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}><View style={{ flex: 1 }}><T v="strong">{x.note}</T><T v="small">{x.when}</T></View><T v="strong" color={x.amount > 0 ? C.leaf : C.ink}>{x.amount > 0 ? '+' : ''}{money(x.amount)}</T></Row>)}</Card> : <Empty icon="chart" art="coin" title="No earnings yet" text="Delivered orders are listed here." />}
        </>
      )}</Load>
    </Screen>
  );
}
