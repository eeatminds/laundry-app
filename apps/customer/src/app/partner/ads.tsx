import { useState } from 'react';
import { View } from 'react-native';
import { Art, Btn, C, Card, Chip, Load, money, Notice, plural, post, Row, Screen, T, useAction, useApi, useAsk, useSession, useToast } from '@laundry/shared';
import { NoShop } from '../../partner-setup';
import { useApp } from '../../state';

export default function Ads() {
  const { shop, reloadShops } = useApp();
  const { config } = useSession();
  const [days, setDays] = useState(3);
  const earnings = useApi(shop ? `/partner/${shop.id}/earnings` : null);
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  if (!shop) return <NoShop />;
  const cost = days * (config?.adPricePerDay || 0);
  const start = () => run(async () => {
    if (!(await ask({ title: `Pay ${money(cost)}?`, body: `${plural(days, 'day')} at the top. Taken from your earnings.`, yes: 'Start' }))) return;
    await post(`/partner/${shop.id}/feature`, { days });
    await Promise.all([reloadShops(), earnings.reload()]);
    toast('You are at the top of the list');
  });
  return (
    <Screen title="Top spot" back="/partner">
      <View style={{ backgroundColor: '#FFE3A3', borderRadius: 26, padding: 20, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><T v="title" style={{ fontSize: 26, lineHeight: 30 }}>Be the first shop people see</T><T color="#573A00" style={{ marginTop: 6 }}>Your shop goes above the others for customers near you. It is marked “Ad”.</T></View>
        <Art name="megaphone" size={100} />
      </View>
      {shop.featuredUntil ? <Notice tone="green" icon="check" text={`You are at the top until ${shop.featuredUntil}. More days are added after that.`} /> : null}
      <Card>
        <T v="head" style={{ marginBottom: 12 }}>For how long?</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>{[1, 3, 7, 14, 30].map((n) => <Chip key={n} title={plural(n, 'day')} on={days === n} onPress={() => setDays(n)} />)}</Row>
        <Row between style={{ marginTop: 18 }}><T>{money(config?.adPricePerDay || 0)} a day</T><T v="title">{money(cost)}</T></Row>
        <Load of={earnings}>{(e) => <T v="small" style={{ marginTop: 4 }}>Your earnings now: {money(Math.max(0, e.balance))}</T>}</Load>
      </Card>
      <Btn title={`Start for ${money(cost)}`} onPress={start} loading={Boolean(busy)} disabled={shop.status !== 'approved' || !earnings.data || earnings.data.balance < cost} />
      {earnings.data && earnings.data.balance < cost ? <T v="small" center style={{ marginTop: 10 }}>You pay from your earnings, so finish a few orders first.</T> : null}
    </Screen>
  );
}
