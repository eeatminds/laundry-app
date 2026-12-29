import { useState } from 'react';
import { View } from 'react-native';
import { Art, Btn, C, Card, Chip, Empty, Field, Load, money, pay, post, Row, Screen, T, toPaise, useAction, useApi, useSession } from '@laundry/shared';

export default function Wallet() {
  const w = useApi('/wallet');
  const { config, refreshMe } = useSession();
  const { busy, run } = useAction();
  const [amount, setAmount] = useState('500');
  const paise = toPaise(amount);
  const add = () => run(async () => {
    const r = await post('/wallet/topup', { amount: paise });
    await pay(r.path, '/wallet');
    await w.reload();
    await refreshMe();
  });
  return (
    <Screen title="Wallet" back="/account" onRefresh={w.reload}>
      <Load of={w}>{(d) => (
        <>
          <Card style={{ backgroundColor: C.neel, padding: 20, paddingRight: 130, overflow: 'hidden' }}><View style={{ position: 'absolute', right: 10, top: 18 }}><Art name="wallet" size={108} /></View><T color="#D3DAFF">Balance</T><T v="display" color="#fff" style={{ fontSize: 42, lineHeight: 50 }}>{money(d.balance)}</T><T v="small" color="#D3DAFF">Refunds and referral rewards also come here.</T></Card>
          <Card>
            <T v="head" style={{ marginBottom: 12 }}>Add money</T>
            {config?.onlinePay ? (
              <>
                <Row gap={8} style={{ marginBottom: 14, flexWrap: 'wrap' }}>{['200', '500', '1000', '2000'].map((a) => <Chip key={a} title={`₹${a}`} on={a === amount} onPress={() => setAmount(a)} />)}</Row>
                <Field label="Amount in rupees" keyboardType="numeric" value={amount} onChangeText={setAmount} maxLength={8} error={paise === null || paise < 1000 || paise > 1000000 ? 'Enter ₹10 to ₹10,000' : ''} />
                <Btn title={paise ? `Add ${money(paise)}` : 'Add money'} onPress={add} loading={Boolean(busy)} disabled={paise === null || paise < 1000 || paise > 1000000} />
              </>
            ) : <T v="small">Online payment is not set up yet.</T>}
          </Card>
          <T v="head" style={{ marginVertical: 8 }}>History</T>
          {d.entries.length ? <Card style={{ paddingVertical: 4 }}>{d.entries.map((e: any, i: number) => (
            <Row key={e.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}><T v="strong">{e.note}</T><T v="small">{e.when}</T></View><T v="strong" color={e.amount > 0 ? C.leaf : C.ink}>{e.amount > 0 ? '+' : ''}{money(e.amount)}</T>
            </Row>
          ))}</Card> : <Empty icon="wallet" title="No entries yet" />}
        </>
      )}</Load>
    </Screen>
  );
}
