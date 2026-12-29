import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Badge, Btn, C, Card, Chip, del, Empty, Field, Icon, Load, patch, perUnit, post, Row, Screen, Segments, Sheet, T, Toggle, toPaise, useAction, useApi, useAsk } from '@laundry/shared';
import { useApp, useCategories } from '../../../state';
import { STARTER } from '../../../starter-items';

type Draft = { id?: number; category: string; name: string; note: string; unit: string; price: string; active: boolean };
export default function Services() {
  const { shop } = useApp();
  const categories = useCategories();
  const list = useApi<any[]>(shop ? `/partner/${shop.id}/services` : null, { poll: 120000 });
  const { busy, run } = useAction();
  const ask = useAsk();
  const [d, setD] = useState<Draft | null>(null);
  if (!shop) return null;
  const price = d ? toPaise(d.price) : null;
  const save = () => run(async () => {
    const body = { category: d!.category, name: d!.name, note: d!.note, unit: d!.unit, price, active: d!.active };
    list.setData(await (d!.id ? patch(`/partner/${shop.id}/services/${d!.id}`, body) : post(`/partner/${shop.id}/services`, body)));
    setD(null);
  });
  const remove = () => run(async () => {
    if (!(await ask({ title: `Delete ${d!.name}?`, body: 'Running orders keep their price.', yes: 'Delete', danger: true }))) return;
    list.setData(await del(`/partner/${shop.id}/services/${d!.id}`));
    setD(null);
  });
  const blank = (category = categories[0]?.id || 'wash_fold'): Draft => ({ category, name: '', note: '', unit: STARTER[category]?.[0]?.unit || 'piece', price: '', active: true });
  return (
    <Screen title="Services and prices" tabs right={<Btn title="Add" icon="plus" small onPress={() => setD(blank())} />} onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? categories.filter((c: any) => rows.some((x: any) => x.category === c.id)).map((c: any) => (
        <Card key={c.id} style={{ paddingBottom: 6 }}>
          <Row style={{ marginBottom: 6 }}><Icon name={c.icon} color={C.neel} size={26} /><T v="head" style={{ flex: 1 }}>{c.name}</T><Btn title="Add" small kind="ghost" onPress={() => setD(blank(c.id))} /></Row>
          {rows.filter((x: any) => x.category === c.id).map((x: any) => (
            <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Edit ${x.name}`} onPress={() => setD({ ...x, price: String(x.price / 100) })}>
              <Row between style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                <View style={{ flex: 1 }}><T v="strong" color={x.active ? undefined : C.mute}>{x.name}</T>{x.note ? <T v="small">{x.note}</T> : null}</View>
                {x.active ? <T v="strong">{perUnit(x.price, x.unit)}</T> : <Badge text="Hidden" />}<Icon name="edit" size={18} color={C.mute} />
              </Row>
            </Pressable>
          ))}
        </Card>
      )) : <Empty icon="tag" title="Add your first service" text="Only you decide the prices. Customers see them on your page." action="Add a service" onAction={() => setD(blank())} />}</Load>
      <Sheet open={Boolean(d)} onClose={() => setD(null)} title={d?.id ? 'Edit service' : 'New service'}>
        {d ? (
          <>
            <Segments value={d.category} onChange={(category) => setD({ ...d, category, unit: d.name ? d.unit : STARTER[category]?.[0]?.unit || d.unit })} items={categories.map((c: any) => ({ id: c.id, label: c.name }))} />
            <View style={{ height: 14 }} />
            {!d.id ? <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 14 }}>{STARTER[d.category]?.map((s) => <Chip key={s.name} title={s.name} on={d.name === s.name} onPress={() => setD({ ...d, name: s.name, unit: s.unit })} />)}</Row> : null}
            <Field label="Name" value={d.name} onChangeText={(name) => setD({ ...d, name })} maxLength={60} />
            <Row gap={8} style={{ marginBottom: 14 }}><Chip title="Price per kg" on={d.unit === 'kg'} onPress={() => setD({ ...d, unit: 'kg' })} /><Chip title="Price per piece" on={d.unit === 'piece'} onPress={() => setD({ ...d, unit: 'piece' })} /></Row>
            <Field label={`Price in rupees ${d.unit === 'kg' ? 'per kg' : 'per piece'}`} value={d.price} keyboardType="decimal-pad" onChangeText={(v) => setD({ ...d, price: v })} maxLength={8} error={d.price && (price === null || price < 100) ? 'Enter a price of ₹1 or more' : ''} />
            <Field label="Short note (optional)" value={d.note} onChangeText={(note) => setD({ ...d, note })} maxLength={140} placeholder="Steam ironed, on a hanger" />
            {d.id ? <Toggle label="Show to customers" on={d.active} onChange={(active) => setD({ ...d, active })} /> : null}
            <Btn title="Save" onPress={save} loading={Boolean(busy)} disabled={d.name.trim().length < 2 || price === null || price < 100} style={{ marginTop: 10 }} />
            {d.id ? <Btn title="Delete" kind="ghost" onPress={remove} /> : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
