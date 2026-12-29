import { router } from 'expo-router';
import { Btn, C, Card, Empty, LaundryTag, Load, money, Row, Screen, T, useApi } from '@laundry/shared';

export default function Offers() {
  const list = useApi<any[]>('/offers');
  return (
    <Screen title="Offers" tabs onRefresh={list.reload}>
      <Card style={{ backgroundColor: C.ink }} onPress={() => router.push('/plus')} label="Plus membership">
        <T v="title" color="#fff">Plus: free delivery</T>
        <T color="#C6CCE4">No pickup or delivery charge on every order above the limit.</T>
        <Btn title="See Plus" kind="gold" small onPress={() => router.push('/plus')} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
      </Card>
      <Load of={list}>{(rows) => rows.length ? rows.map((c: any) => (
        <Card key={c.id} onPress={c.shopId ? () => router.push(`/shop/${c.shopId}`) : undefined}>
          <T v="head">{c.title}</T>
          <T v="small" style={{ marginBottom: 10 }}>{c.shopName ? `Only at ${c.shopName}` : 'At every shop'}{c.minOrder ? ` · orders above ${money(c.minOrder)}` : ''}{c.firstOrder ? ' · first order only' : ''}</T>
          <Row between><LaundryTag code={c.code} big /><T v="small">Enter at checkout</T></Row>
        </Card>
      )) : <Empty icon="tag" title="No offers right now" text="Check again soon." />}</Load>
    </Screen>
  );
}
