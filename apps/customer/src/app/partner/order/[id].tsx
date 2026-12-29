import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { absolute, Avatar, BillView, Btn, C, Card, Chip, Empty, Field, Icon, ItemPicture, LaundryTag, Load, money, Notice, perUnit, PhotoField, post, qty, Row, Screen, Segments, Sheet, STAGE_LABEL, StatusBadge, Stepper, T, Upload, call, useAction, useApi, useToast } from '@laundry/shared';

const PREF: Record<string, string> = { starch: 'Starch on cottons', separateWhites: 'Whites separately', softener: 'Fabric softener', hang: 'Return on hangers', noFragrance: 'No fragrance' };
const REJECT = ['Too busy today', 'Closing early', 'We do not clean these items', 'Machine is not working'];

export default function PartnerOrder() {
  const { id, reject } = useLocalSearchParams<{ id: string; reject?: string }>();
  const order = useApi(`/partner/order/${id}`, { poll: 12000 });
  const { busy, run } = useAction();
  const toast = useToast();
  const [rejecting, setRejecting] = useState(Boolean(reject));
  const [reason, setReason] = useState('');
  const o = order.data;
  const act = (path: string, body: any = {}, done = '') => run(async () => {
    order.setData(await post(`/partner/order/${id}/${path}`, body));
    setRejecting(false);
    if (done) toast(done);
  }, path);
  const footer = !o ? undefined : o.status === 'placed' && o.canDecide ? (
    <Row><Btn title="Reject" kind="danger" onPress={() => setRejecting(true)} style={{ flex: 1 }} /><Btn title="Accept order" onPress={() => act('accept', {}, 'Accepted. We will send a driver.')} loading={busy === 'accept'} style={{ flex: 2 }} /></Row>
  ) : o.status === 'processing' && o.canWork ? <Btn title="Done, send it back" icon="check" onPress={() => act('ready', {}, 'We are finding a driver for the return.')} loading={busy === 'ready'} /> : undefined;

  return (
    <Screen title="Order" back="/partner" right={o ? <LaundryTag code={o.code} /> : undefined} footer={footer} onRefresh={order.reload}>
      <Load of={order}>{() => {
        const driver = o.trip?.driver;
        const prefs = Object.keys(PREF).filter((k) => o.prefs[k]);
        return (
          <>
            <Card>
              <Row between><T v="title" style={{ flex: 1 }}>{o.from ? o.from.name : o.customer.name}</T><StatusBadge status={o.status} /></Row>
              <T v="small">{o.from ? `Its customer: ${o.customer.name}, ${o.customer.area}` : o.customer.area}{o.washedBy && !o.from ? ` · washed by ${o.washedBy.name}` : ''}</T>
              <Row gap={24} style={{ marginTop: 12 }}>
                <View><T v="small">Pickup</T><T v="strong">{o.pickupLabel}</T></View>
              </Row>
              <View style={{ marginTop: 6 }}><T v="small">Give back</T><T v="strong">{o.returnLabel}</T></View>
              {o.express ? <View style={{ marginTop: 10 }}><Notice tone="amber" icon="bolt" text="Express order: do this one first." /></View> : null}
              {!['delivered', 'cancelled'].includes(o.status) ? <Row style={{ marginTop: 12 }}><Btn title={o.from ? 'Call the hotel' : 'Call'} icon="phone" kind="soft" small onPress={() => call(o.from ? o.from.phone : o.customer.phone)} style={{ flex: 1 }} />{o.canDecide ? <Btn title="Chat" icon="chat" kind="soft" small onPress={() => router.push(`/chat/${o.id}/shop`)} style={{ flex: 1 }} /> : null}</Row> : null}
            </Card>

            {o.shopInCode ? <Code label="Code for the driver" code={o.shopInCode} text={`Say this after you get ${o.bags} bag${o.bags === 1 ? '' : 's'}.`} /> : null}
            {o.shopOutCode ? <Code label="Code for the driver" code={o.shopOutCode} text={`Say this when you hand over ${o.bags} bag${o.bags === 1 ? '' : 's'}.`} /> : null}
            {driver && ['accepted', 'picked_up', 'ready', 'out_for_delivery'].includes(o.status) ? (
              <Card><Row gap={12}><Avatar uri={absolute(driver.photo)} name={driver.name} /><View style={{ flex: 1 }}><T v="strong">{driver.name}</T><T v="small">{driver.vehicleNo}{driver.etaMin && driver.heading === 'shop' ? ` · about ${driver.etaMin} min away` : ''}</T></View><Btn title="Call" small kind="soft" onPress={() => call(driver.phone)} /><Btn title="Chat" small kind="soft" onPress={() => router.push(`/chat/${o.id}/shopdriver`)} /></Row></Card>
            ) : o.status === 'ready' ? <Notice icon="bike" text={o.trip?.scheduledLabel ? `A driver comes from ${o.trip.scheduledLabel}.` : 'Finding a driver. Keep the bags packed.'} /> : o.status === 'accepted' ? <Notice icon="bike" text={o.trip?.scheduledLabel ? `Pickup is planned. A driver is assigned from ${o.trip.scheduledLabel}.` : 'Finding a driver to collect the clothes.'} /> : null}
            {o.unwashed && o.status === 'ready' ? <Notice tone="red" icon="help" text="The customer declined the bill. Do not wash. Give the clothes back as they came." /> : null}
            {o.status === 'awaiting_approval' ? <Notice tone="amber" icon="clock" text={`Waiting for the customer to approve ${money(o.total)}. Do not wash yet.`} /> : null}
            {o.status === 'cancelled' ? <Notice tone="red" icon="close" text={`Cancelled: ${o.cancelReason}`} /> : null}

            {o.status === 'at_shop' && o.canWork ? <Weigh o={o} busy={busy === 'weigh'} onSave={(b) => act('weigh', b, 'Final bill saved')} /> : (
              <Card>
                <T v="head" style={{ marginBottom: 4 }}>Clothes</T>
                {o.items.map((i: any) => <Row key={i.serviceId} gap={12} style={{ paddingVertical: 7 }}><ItemPicture item={i} size={44} /><T style={{ flex: 1 }}>{i.name}</T><T v="strong">{qty(i.qty, i.unit)}</T></Row>)}
              </Card>
            )}
            {o.status === 'processing' && o.canWork ? (
              <Card>
                <T v="head" style={{ marginBottom: 12 }}>Where is the work now?</T>
                <Segments value={o.stage} onChange={(s) => act('stage', { stage: s })} items={Object.entries(STAGE_LABEL).map(([i, label]) => ({ id: i, label }))} />
                <T v="small" style={{ marginTop: 10 }}>The customer sees this.</T>
              </Card>
            ) : null}
            {prefs.length || o.note ? (
              <Card>
                <T v="head" style={{ marginBottom: 8 }}>Instructions</T>
                {prefs.map((k) => <Row key={k} style={{ paddingVertical: 4 }}><Icon name="check" size={18} color={C.neel} weight={2.4} /><T>{PREF[k]}</T></Row>)}
                {o.note ? <T style={{ marginTop: 6 }}>“{o.note}”</T> : null}
              </Card>
            ) : null}
            <Card>
              <Row between><T v="head">You earn</T><T v="head" color={C.leaf}>{money(o.earning)}</T></Row>
              {o.bill ? (
                <>
                  <T v="small" style={{ marginBottom: 12 }}>After {money(o.commission)} commission{o.washedBy ? ` and ${money(o.partnerShare)} for ${o.washedBy.name}` : ''}{o.billed ? '' : ', before weighing'}{o.bill.tax ? `. Includes ${money(o.bill.tax)} GST that you pay to the government` : ''}</T>
                  <BillView bill={o.bill} estimate={!o.billed} />
                  <T v="small" style={{ marginTop: 8 }}>{o.paid ? 'Paid by the customer' : 'The driver or the app collects the money'}</T>
                </>
              ) : <T v="small">Your share from {o.from?.name}{o.billed ? '' : ', before weighing'}</T>}
            </Card>
            <Btn title="Get help with this order" icon="help" kind="ghost" onPress={() => router.push({ pathname: '/help', params: { orderId: o.id, code: o.code } })} />
            <Sheet open={rejecting} onClose={() => setRejecting(false)} title="Why not?">
              <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 18 }}>{REJECT.map((r) => <Chip key={r} title={r} on={r === reason} onPress={() => setReason(r)} />)}</Row>
              <Btn title="Reject order" kind="danger" disabled={!reason} loading={busy === 'reject'} onPress={() => act('reject', { reason })} />
            </Sheet>
          </>
        );
      }}</Load>
    </Screen>
  );
}

const Code = ({ label, code, text }: { label: string; code: string; text: string }) => (
  <Card style={{ backgroundColor: C.ink }}><Row between gap={14}><View style={{ flex: 1 }}><T v="strong" color="#fff">{label}</T><T v="small" color="#C6CCE4">{text}</T></View><T v="display" color={C.marigold} style={{ letterSpacing: 4 }}>{code}</T></Row></Card>
);

/** Weigh and count what really arrived. Extra items from the price list can be added. */
function Weigh({ o, onSave, busy }: { o: any; onSave: (b: any) => void; busy: boolean }) {
  const [lines, setLines] = useState<any[]>([]);
  const [bags, setBags] = useState(o.bags || 1);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Upload>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => { setLines(o.items.map((i: any) => ({ serviceId: i.serviceId, name: i.name, unit: i.unit, price: i.price, qty: i.qty }))); }, [o.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = lines.reduce((s, l) => s + Math.round(l.price * l.qty), 0);
  const more = (o.catalog as any[]).filter((s) => !lines.some((l) => l.serviceId === s.id));
  const set = (sid: number, v: number) => setLines(lines.map((l) => (l.serviceId === sid ? { ...l, qty: v } : l)));
  return (
    <Card style={{ borderWidth: 2, borderColor: C.neel }}>
      <T v="head">Weigh and count</T>
      <T v="small" style={{ marginBottom: 6 }}>This makes the final bill. The customer must agree if it is much higher than the estimate.</T>
      {lines.map((l) => (
        <View key={l.serviceId} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
          <Row between>
            <View style={{ flex: 1 }}><T v="strong">{l.name}</T><T v="small">{perUnit(l.price, l.unit)}</T></View>
            {l.unit === 'kg' ? <View style={{ width: 118, marginBottom: -16 }}><KgField value={l.qty} name={l.name} onChange={(v) => set(l.serviceId, v)} /></View> : <Stepper value={l.qty} onChange={(v) => set(l.serviceId, v)} />}
          </Row>
        </View>
      ))}
      <Btn title="Add an item that was not listed" icon="plus" kind="ghost" small onPress={() => setAdding(true)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      <Row between style={{ paddingVertical: 12 }}><T v="strong">Bags after packing</T><Stepper value={bags} min={1} onChange={setBags} /></Row>
      <Field label="Note for the customer (optional)" value={note} onChangeText={setNote} maxLength={300} placeholder="One shirt has a torn pocket" />
      <PhotoField label="Photo on the scale (optional)" kind="order" value={photo} onChange={setPhoto} />
      <Btn title={`Save final bill, ${money(total)} laundry`} loading={busy} disabled={!total} onPress={() => onSave({ lines: lines.map((l) => ({ serviceId: l.serviceId, qty: l.qty })), bags, note, photo: photo?.id })} />
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add an item">
        {more.length ? more.map((s) => <Card key={s.id} label={s.name} style={{ backgroundColor: C.mist }} onPress={() => { setLines([...lines, { serviceId: s.id, name: s.name, unit: s.unit, price: s.price, qty: 1 }]); setAdding(false); }}><Row between><T v="strong" style={{ flex: 1 }}>{s.name}</T><T v="small">{perUnit(s.price, s.unit)}</T></Row></Card>) : <Empty icon="tag" title="Everything is already listed" />}
      </Sheet>
    </Card>
  );
}
function KgField({ value, onChange, name }: { value: number; onChange: (v: number) => void; name: string }) {
  const [text, setText] = useState(String(value));
  return <Field label="" accessibilityLabel={`${name}, weight in kg`} value={text} keyboardType="decimal-pad" maxLength={6} right={<T v="strong">kg</T>} onChangeText={(t) => { setText(t); const n = Number(t); if (t && Number.isFinite(n) && n >= 0) onChange(Math.round(n * 100) / 100); else onChange(0); }} />;
}
