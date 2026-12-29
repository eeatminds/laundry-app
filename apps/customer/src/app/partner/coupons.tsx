import { useState } from 'react';
import { Btn, C, Card, Chip, Empty, Field, LaundryTag, Load, money, plural, post, Row, Screen, Sheet, T, Toggle, toPaise, useAction, useApi } from '@laundry/shared';
import { NoShop } from '../../partner-setup';
import { useApp } from '../../state';

const BLANK = { code: '', kind: 'pct', value: '', minOrder: '', maxDiscount: '', firstOrder: false };
export default function Coupons() {
  const { shop } = useApp();
  const list = useApi<any[]>(shop ? `/partner/${shop.id}/coupons` : null);
  const { busy, run } = useAction();
  const [d, setD] = useState<typeof BLANK | null>(null);
  if (!shop) return <NoShop />;
  const pct = d?.kind === 'pct';
  const value = d ? (pct ? Number(d.value) : toPaise(d.value)) : 0;
  const min = d ? toPaise(d.minOrder || '0') : 0;
  const max = d ? toPaise(d.maxDiscount || '0') : 0;
  const valid = d && /^[A-Za-z0-9]{3,15}$/.test(d.code) && value && value > 0 && (!pct || value <= 90) && min !== null && max !== null;
  const title = d && valid ? `${pct ? `${value}% off` : `${money(value!)} off`}${min ? ` above ${money(min)}` : ''}` : '';
  const save = () => run(async () => {
    list.setData(await post(`/partner/${shop.id}/coupons`, { code: d!.code, title, kind: d!.kind, value, minOrder: min, maxDiscount: pct ? max : 0, firstOrder: d!.firstOrder }));
    setD(null);
  });
  return (
    <Screen title="Your offers" back="/partner/shop" right={<Btn title="New" icon="plus" small onPress={() => setD(BLANK)} />} onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? rows.map((c: any) => (
        <Card key={c.id}>
          <Row between><LaundryTag code={c.code} /><T v="small">Used {plural(c.used, 'time')}</T></Row>
          <T v="head" style={{ marginTop: 10 }}>{c.title}</T>
          <Toggle label={c.active ? 'Customers can use it' : 'Stopped'} on={c.active} onChange={(on) => run(async () => list.setData(await post(`/partner/${shop.id}/coupons/${c.id}/active`, { on })))} />
        </Card>
      )) : <Empty icon="tag" art="ticket" title="No offers yet" text="A first-order discount is a good way to start. The discount comes out of your share." action="Make an offer" onAction={() => setD(BLANK)} />}</Load>
      <Sheet open={Boolean(d)} onClose={() => setD(null)} title="New offer">
        {d ? (
          <>
            <Field label="Code" value={d.code} onChangeText={(code) => setD({ ...d, code: code.toUpperCase().trim() })} autoCapitalize="characters" autoCorrect={false} maxLength={15} placeholder="WELCOME20" hint="3 to 15 letters or numbers. Each customer can use it once." />
            <Row gap={8} style={{ marginBottom: 14 }}><Chip title="Percent off" on={pct} onPress={() => setD({ ...d, kind: 'pct' })} /><Chip title="Rupees off" on={!pct} onPress={() => setD({ ...d, kind: 'flat' })} /></Row>
            <Field label={pct ? 'Percent off (1 to 90)' : 'Rupees off'} value={d.value} onChangeText={(v) => setD({ ...d, value: v })} keyboardType="numeric" maxLength={6} />
            <Field label="Only for orders above (optional)" value={d.minOrder} onChangeText={(v) => setD({ ...d, minOrder: v })} keyboardType="numeric" maxLength={6} placeholder="Rupees" />
            {pct ? <Field label="Highest discount (optional)" value={d.maxDiscount} onChangeText={(v) => setD({ ...d, maxDiscount: v })} keyboardType="numeric" maxLength={6} placeholder="Rupees" /> : null}
            <Toggle label="Only for a customer's first order" on={d.firstOrder} onChange={(firstOrder) => setD({ ...d, firstOrder })} />
            {title ? <T v="small" color={C.leaf} style={{ marginVertical: 10 }}>Customers will see: {title}</T> : null}
            <Btn title="Start offer" onPress={save} loading={Boolean(busy)} disabled={!valid} style={{ marginTop: 6 }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
