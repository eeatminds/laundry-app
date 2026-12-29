import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, C, Card, DayBars, Empty, F, Load, money, pay, plural, post, Row, Screen, Skeleton, T, useAction, useApi, useAsk, useSession, useToast, WeekNav } from '@laundry/shared';
import { useDriver } from '../../driver-state';

const ROWS: [string, string][] = [['trips', 'Trip fares'], ['tips', 'Tips'], ['bonus', 'Bonuses']];
export default function Earnings() {
  const [back, setBack] = useState(0);
  const e = useApi(`/driver/earnings?back=${back}`);
  const { reload } = useDriver();
  const { config } = useSession();
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const cashOut = () => run(async () => {
    if (!(await ask({ title: `Send ${money(e.data.payable)} to your bank?`, yes: 'Send' }))) return;
    await post('/driver/cashout');
    await e.reload();
    toast('Requested. Our office sends it to your bank.');
  }, 'out');
  const deposit = () => run(async () => {
    const r = await post('/driver/deposit');
    await pay(r.path, '/earnings');
    await Promise.all([e.reload(), reload()]);
  }, 'in');
  return (
    <Screen title="Earnings" tabs onRefresh={e.reload}>
      <Load of={e} wait={<Skeleton rows={3} height={170} />}>{(d) => (
        <>
          <Card>
            <WeekNav title={d.title} back={back} onChange={setBack} />
            <T v="display" center style={{ fontSize: 44, lineHeight: 50, marginTop: 8 }}>{money(d.days.reduce((s: number, x: any) => s + x.amount, 0))}</T>
            {d.week.tips ? <View style={{ alignSelf: 'center', backgroundColor: C.leafSoft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 }}><T v="small" color="#0A5A3F" style={{ fontFamily: F.semi }}>Includes {money(d.week.tips)} from customer tips</T></View> : null}
            <DayBars days={d.days} value={(x) => x.amount} note={(x) => plural(x.trips, 'trip')} />
            <View style={{ marginTop: 14 }}>{ROWS.map(([k, label]) => <Row key={k} between style={{ paddingVertical: 5 }}><T color={C.mute}>{label}</T><T v="strong">{money(d.week[k])}</T></Row>)}</View>
          </Card>
          <Card style={{ backgroundColor: C.ink }}>
            <T color="#C6CCE4">Ready to withdraw</T>
            <T v="display" color="#fff" style={{ fontSize: 44, lineHeight: 52 }}>{money(d.payable)}</T>
            <T v="small" color="#C6CCE4" style={{ marginBottom: 14 }}>Earned {money(d.owed)}{d.cash ? `, less ${money(d.cash)} cash you hold` : ''}. Paid every week, or cash out any day.</T>
            <Btn title="Cash out now" kind="gold" disabled={!d.payable} onPress={cashOut} loading={busy === 'out'} />
          </Card>
          <Card>
            <Row between><View style={{ flex: 1 }}><T v="head">Cash in hand: {money(d.cash)}</T><T v="small">From cash orders. Limit {money(d.cashLimit)}.</T></View>{d.cash > 0 && config?.onlinePay ? <Btn title="Deposit" small kind="soft" onPress={deposit} loading={busy === 'in'} /> : null}</Row>
            {d.cash > 0 && !config?.onlinePay ? <T v="small" style={{ marginTop: 6 }}>Give it to our office. It is also taken off your payout.</T> : null}
          </Card>
          {d.payouts.length ? <Card><T v="head" style={{ marginBottom: 6 }}>Payouts</T>{d.payouts.map((p: any) => <Row key={p.id} between style={{ paddingVertical: 8 }}><View style={{ flex: 1 }}><T v="strong">{money(p.amount)}</T><T v="small">{p.when}{p.utr ? ` · UTR ${p.utr}` : ''}</T></View><Badge text={{ pending: 'On its way', paid: 'Paid', failed: 'Failed' }[p.status as string] || p.status} tone={p.status === 'paid' ? 'green' : p.status === 'failed' ? 'red' : 'amber'} /></Row>)}</Card> : null}
          <T v="head" style={{ marginVertical: 8 }}>Every entry</T>
          {d.ledger.length ? <Card style={{ paddingVertical: 4 }}>{d.ledger.map((x: any, i: number) => { const v = x.amount || x.cash; return <Row key={x.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}><View style={{ flex: 1 }}><T v="strong">{x.note}</T><T v="small">{x.when}{x.cash ? ' · cash' : ''}</T></View><T v="strong" color={x.cash ? C.mute : v > 0 ? C.leaf : C.ink}>{v > 0 ? '+' : ''}{money(v)}</T></Row>; })}</Card> : <Empty icon="wallet" art="coin" title="Nothing yet" text="Finish a trip to see it here." />}
        </>
      )}</Load>
    </Screen>
  );
}
