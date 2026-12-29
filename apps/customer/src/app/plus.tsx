import { View } from 'react-native';
import { Art, Btn, C, Card, Icon, money, pay, post, Row, Screen, T, useAction, useAsk, useSession, useToast } from '@laundry/shared';

export default function Plus() {
  const { me, config, refreshMe } = useSession();
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const m = config?.member;
  if (!m || !me) return <Screen title="Plus" back>{null}</Screen>;
  const buy = (method: string) => run(async () => {
    if (method === 'wallet' && !(await ask({ title: `Pay ${money(m.price)} from your wallet?`, body: `Plus starts now and lasts ${m.days} days. It does not renew by itself.`, yes: 'Pay' }))) return;
    const r = await post('/membership', { method });
    if (r.path) await pay(r.path, '/plus');
    await refreshMe();
    if (r.paid) toast('Plus is on');
  }, method);
  return (
    <Screen title="Plus" back="/account">
      <View style={{ backgroundColor: C.ink, borderRadius: 26, padding: 22, overflow: 'hidden', marginBottom: 12 }}>
        <View style={{ alignItems: 'center', marginBottom: 12 }}><Art name="rider" size={170} width={212} /></View>
        <T v="display" color={C.marigold} style={{ fontSize: 35, lineHeight: 38 }}>Free pickup and delivery</T>
        <T color="#D5DAEE" style={{ marginTop: 8, fontSize: 17 }}>On every order above {money(m.minOrder)}, from any shop, for {m.days} days.</T>
      </View>
      <Card>
        {[`No pickup and delivery charge above ${money(m.minOrder)}`, 'Works together with shop offers', 'Does not renew by itself'].map((t) => <Row key={t} style={{ paddingVertical: 7 }}><Icon name="check" color={C.leaf} weight={2.4} /><T style={{ flex: 1 }}>{t}</T></Row>)}
      </Card>
      {me.memberUntil ? <Card style={{ backgroundColor: C.leafSoft }}><T v="strong">Plus is on until {me.memberUntilLabel}</T><T v="small">Buying again adds {m.days} more days.</T></Card> : null}
      {config.onlinePay ? <Btn title={`${me.memberUntil ? 'Add' : 'Get'} ${m.days} days for ${money(m.price)}`} onPress={() => buy('online')} loading={busy === 'online'} /> : null}
      <Btn title={`Pay from wallet (${money(me.wallet)})`} kind="ghost" disabled={me.wallet < m.price} onPress={() => buy('wallet')} loading={busy === 'wallet'} />
    </Screen>
  );
}
