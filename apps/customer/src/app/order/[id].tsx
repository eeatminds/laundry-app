import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { absolute, Avatar, BillView, Btn, C, Card, Chip, Field, get, LaundryTag, Load, MapBox, money, Notice, ORDER_STATUS, pay as openPay, post, qty, Rating, Row, Screen, Sheet, STAGE_LABEL, Stars, StatusBadge, T, call, useAction, useApi, useAsk, useSession, useToast } from '@laundry/shared';
import { Cart, useApp } from '../../state';
import { CareTrack } from '../../track';

const CANCEL_REASONS = ['Changed my mind', 'Booked by mistake', 'Pickup is too late', 'Wrong address or items'];
const VEHICLE: Record<string, string> = { bike: 'Bike', scooter: 'Scooter', electric: 'Electric scooter', cycle: 'Cycle', auto: 'Auto', van: 'Van' };
const EVENT: Record<string, string> = {
  placed: 'Order placed', accepted: 'Shop accepted', picked_up: 'Clothes picked up', at_shop: 'Reached the shop', awaiting_approval: 'Final bill sent to you', processing: 'Work started',
  washing: 'Washing', drying: 'Drying', ironing: 'Ironing', packing: 'Packing', ready: 'Ready to come back', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled',
  paid: 'Paid', declined: 'Final bill declined', refund: 'Refund to your wallet',
  driver_pickup: 'Driver on the way to you', driver_delivery: 'Driver found for the return', driver_changed: 'Looking for another driver',
};

/** One plain sentence that says what is happening now. */
function headline(o: any) {
  const d = o.trip?.driver;
  if (o.status === 'placed') return 'Waiting for the shop to accept';
  if (o.status === 'accepted') return d ? (o.trip.status === 'arrived' ? 'Your driver is at the door' : `${d.name} is coming to collect`) : o.trip?.scheduledLabel ? `Pickup ${o.pickupLabel}` : 'Finding a driver for pickup';
  if (o.status === 'picked_up') return 'Your clothes are on the way to the shop';
  if (o.status === 'at_shop') return 'The shop is weighing your clothes';
  if (o.status === 'awaiting_approval') return 'Please check your final bill';
  if (o.status === 'processing') return `${STAGE_LABEL[o.stage] || 'Washing'} now`;
  if (o.status === 'ready') return d ? `${d.name} is going to the shop to collect` : o.trip?.scheduledLabel ? `Ready. Coming back ${o.returnLabel}` : 'Ready. Finding a driver to bring it back';
  if (o.status === 'out_for_delivery') return o.trip?.status === 'arrived' ? 'Your driver is at the door' : 'On the way back to you';
  return o.status === 'delivered' ? 'Delivered' : 'Cancelled';
}

export default function Order() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useApi(`/orders/${id}`, { poll: 12000 });
  const { me, refreshMe } = useSession();
  const { setCart } = useApp();
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const [sheet, setSheet] = useState<'' | 'cancel' | 'pay'>('');
  const [reason, setReason] = useState('');
  const [stars, setStars] = useState({ shop: 0, driver: 0 });
  const [comment, setComment] = useState('');
  const o = order.data;
  const act = (path: string, body: any = {}, done = '') => run(async () => {
    order.setData(await post(`/orders/${id}/${path}`, body));
    refreshMe().catch(() => {});
    setSheet('');
    if (done) toast(done);
  }, path);
  const pay = (method: string) => run(async () => {
    const r = await post(`/orders/${id}/pay`, { method });
    setSheet('');
    if (r.path) await openPay(r.path, `/order/${id}`);
    await order.reload();
    refreshMe().catch(() => {});
  }, 'pay');
  const again = () => run(async () => {
    const s = await get(`/shops/${o.shop.id}`);
    const items: Cart['items'] = {};
    for (const i of o.items) {
      const now = s.services.find((x: any) => x.id === i.serviceId);
      if (now && (i.estQty || i.qty)) items[now.id] = { name: now.name, unit: now.unit, price: now.price, qty: i.estQty || i.qty };
    }
    if (!Object.keys(items).length) throw new Error('These items are not sold any more. Open the shop to choose new ones.');
    setCart({ shopId: s.id, shopName: s.name, items });
    router.push('/checkout');
  }, 'again');

  return (
    <Screen title="Your order" back="/orders" right={o ? <LaundryTag code={o.code} /> : undefined} onRefresh={order.reload}>
      <Load of={order}>{() => {
        const live = !['delivered', 'cancelled'].includes(o.status);
        const driver = o.trip?.driver;
        const showMap = live && (driver?.lat != null) && ['accepted', 'picked_up', 'ready', 'out_for_delivery'].includes(o.status);
        const markers = showMap ? [
          { id: 'home', kind: 'home', lat: o.address.lat, lng: o.address.lng }, { id: 'shop', kind: 'shop', lat: o.shop.lat, lng: o.shop.lng }, { id: 'driver', kind: 'driver', lat: driver.lat, lng: driver.lng },
        ] as any : [];
        return (
          <>
            {o.status !== 'cancelled' ? (
              <Card>
                <T v="title">{headline(o)}</T>
                <T v="small" style={{ marginTop: 2, marginBottom: 14 }}>
                  {driver?.etaMin && live ? `About ${driver.etaMin} min away. ` : ''}{o.status === 'delivered' ? o.deliveredLabel : ['placed', 'accepted'].includes(o.status) ? `Pickup: ${o.pickupLabel}` : `Return: ${o.returnLabel}`}
                </T>
                <CareTrack status={o.status} stage={o.stage} />
              </Card>
            ) : <Notice tone="red" icon="close" text={`Cancelled. ${o.cancelReason || ''}`} />}

            {showMap ? <View style={{ marginBottom: 12 }}><MapBox height={230} markers={markers} /></View> : null}

            {o.pickupCode && o.status === 'accepted' ? <CodeCard label="Pickup code" code={o.pickupCode} text="Tell the driver this code only when you hand over your clothes." /> : null}
            {o.deliveryCode ? <CodeCard label="Delivery code" code={o.deliveryCode} text="Tell the driver this code only after you have your clothes back." /> : null}

            {driver && live ? (
              <Card>
                <Row gap={12}>
                  <Avatar uri={absolute(driver.photo)} name={driver.name} size={52} />
                  <View style={{ flex: 1 }}><T v="strong">{driver.name}</T><T v="small">{VEHICLE[driver.vehicle] || 'Vehicle'}{driver.vehicleNo ? ` · ${driver.vehicleNo}` : ''}</T><Rating rating={driver.rating} /></View>
                </Row>
                <Row style={{ marginTop: 12 }}>
                  <Btn title="Call" icon="phone" kind="soft" small onPress={() => call(driver.phone)} style={{ flex: 1 }} />
                  <Btn title="Chat" icon="chat" kind="soft" small onPress={() => router.push(`/chat/${o.id}/driver`)} style={{ flex: 1 }} />
                </Row>
              </Card>
            ) : null}

            {o.status === 'awaiting_approval' ? (
              <Card style={{ borderWidth: 2, borderColor: C.marigold }}>
                <T v="head">Final bill: {money(o.total)}</T>
                <T style={{ marginVertical: 6 }}>That is {money(o.billRise)} more than the estimate of {money(o.estimate)}. The wash starts when you say yes.</T>
                {o.weighNote ? <T v="small">Shop: {o.weighNote}</T> : null}
                {o.weighPhoto ? <Image source={{ uri: absolute(o.weighPhoto) }} style={{ height: 180, borderRadius: 12, marginTop: 10 }} /> : null}
                <Btn title="Approve and start the wash" onPress={() => act('approve', {}, 'Approved')} loading={busy === 'approve'} style={{ marginTop: 12 }} />
                <Btn title="Decline, return my clothes" kind="ghost" onPress={async () => { if (await ask({ title: 'Return clothes unwashed?', body: 'You pay only the pickup and delivery charge.', yes: 'Return them', danger: true })) act('decline'); }} />
              </Card>
            ) : null}

            {o.canPay ? (
              <Card>
                <Row between><View style={{ flex: 1 }}><T v="head">{money(o.total)} to pay</T><T v="small">{o.payMethod === 'cash' ? 'Pay the driver in cash, or pay now.' : 'Pay now, or give the driver cash.'}</T></View><Btn title="Pay now" small onPress={() => setSheet('pay')} /></Row>
              </Card>
            ) : null}

            {o.status === 'delivered' && !o.review ? (
              <Card>
                <T v="head" style={{ marginBottom: 10 }}>How did it go?</T>
                <T v="small">The wash at {o.shop.name}</T>
                <View style={{ marginVertical: 8 }}><Stars value={stars.shop} size={34} onChange={(n) => setStars({ ...stars, shop: n })} /></View>
                {stars.shop ? (
                  <>
                    <T v="small">The driver</T>
                    <View style={{ marginVertical: 8 }}><Stars value={stars.driver} size={34} onChange={(n) => setStars({ ...stars, driver: n })} /></View>
                    <Field label="Say more (optional)" value={comment} onChangeText={setComment} maxLength={500} multiline />
                    <Btn title="Send rating" loading={busy === 'review'} onPress={() => act('review', { shopStars: stars.shop, driverStars: stars.driver || undefined, comment }, 'Thank you')} />
                  </>
                ) : null}
              </Card>
            ) : null}
            {o.review ? <Card><Row between><T v="strong">You rated this order</T><Stars value={o.review.shopStars} size={16} /></Row>{o.review.reply ? <T v="small" style={{ marginTop: 6 }}>{o.shop.name}: {o.review.reply}</T> : null}</Card> : null}

            <Card>
              <Row between style={{ marginBottom: 6 }}><T v="head" style={{ flex: 1 }}>{o.shop.name}</T><StatusBadge status={o.status} /></Row>
              {o.items.map((i: any) => (
                <Row key={`${i.serviceId}-${i.name}`} between style={{ paddingVertical: 7 }}>
                  <T style={{ flex: 1 }}>{i.name} <T v="small">× {qty(i.qty, i.unit)}{o.billed && i.qty !== i.estQty ? ` (you said ${qty(i.estQty, i.unit)})` : ''}</T></T>
                  <T>{money(Math.round(i.price * i.qty))}</T>
                </Row>
              ))}
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 10 }} />
              <BillView bill={o.bill} estimate={!o.billed} />
              <Row between style={{ marginTop: 10 }}><T v="small">{o.paid ? `Paid by ${o.paidVia === 'cash' ? 'cash' : o.paidVia === 'wallet' ? 'wallet' : 'online payment'}` : o.status === 'cancelled' ? 'Nothing to pay' : 'Not paid yet'}</T>{o.refunded ? <T v="small" color={C.leaf}>{money(o.refunded)} refunded to wallet</T> : null}</Row>
              {live ? <Row style={{ marginTop: 12 }}><Btn title="Call shop" icon="phone" kind="soft" small onPress={() => call(o.shop.phone)} style={{ flex: 1 }} /><Btn title="Chat with shop" icon="chat" kind="soft" small onPress={() => router.push(`/chat/${o.id}/shop`)} style={{ flex: 1.3 }} /></Row> : null}
            </Card>

            <Card>
              <T v="head" style={{ marginBottom: 10 }}>What happened</T>
              {o.timeline.slice().reverse().map((e: any, i: number) => (
                <Row key={`${e.at}-${i}`} gap={12} style={{ alignItems: 'flex-start', paddingBottom: 12 }}>
                  <View style={{ width: 11, height: 11, borderRadius: 6, marginTop: 6, backgroundColor: i ? '#B9C3F4' : C.neel }} />
                  <View style={{ flex: 1 }}><T v="strong">{EVENT[e.status] || ORDER_STATUS[e.status]?.label || e.status}</T>{e.note ? <T v="small">{e.note}</T> : null}</View>
                  <T v="small">{e.when}</T>
                </Row>
              ))}
              <T v="small">{o.address.label}: {o.address.house}, {o.address.area}</T>
            </Card>

            {!live ? <Btn title="Order again" onPress={again} loading={busy === 'again'} /> : null}
            <Btn title="Get help with this order" icon="help" kind="ghost" onPress={() => router.push({ pathname: '/help', params: { orderId: o.id, code: o.code } })} />
            {o.canCancel ? <Btn title="Cancel order" kind="ghost" onPress={() => setSheet('cancel')} /> : null}

            <Sheet open={sheet === 'cancel'} onClose={() => setSheet('')} title="Cancel this order?">
              <T v="small" style={{ marginBottom: 12 }}>Free until the driver has your clothes.</T>
              <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 18 }}>{CANCEL_REASONS.map((r) => <Chip key={r} title={r} on={r === reason} onPress={() => setReason(r)} />)}</Row>
              <Btn title="Cancel order" kind="danger" disabled={!reason} loading={busy === 'cancel'} onPress={() => act('cancel', { reason }, 'Order cancelled')} />
            </Sheet>
            <PaySheet open={sheet === 'pay'} onClose={() => setSheet('')} total={o.total} wallet={me?.wallet || 0} onPay={pay} busy={busy === 'pay'} />
          </>
        );
      }}</Load>
    </Screen>
  );
}

const CodeCard = ({ label, code, text }: { label: string; code: string; text: string }) => (
  <Card style={{ backgroundColor: C.ink }}>
    <Row between gap={14}>
      <View style={{ flex: 1 }}><T v="strong" color="#fff">{label}</T><T v="small" color="#C6CCE4">{text}</T></View>
      <T v="display" color={C.marigold} style={{ letterSpacing: 4 }}>{code}</T>
    </Row>
  </Card>
);

function PaySheet({ open, onClose, total, wallet, onPay, busy }: { open: boolean; onClose: () => void; total: number; wallet: number; onPay: (m: string) => void; busy: boolean }) {
  const { config } = useSession();
  return (
    <Sheet open={open} onClose={onClose} title={`Pay ${money(total)}`}>
      {config?.onlinePay ? <Btn title="UPI, card or net banking" icon="card" onPress={() => onPay('online')} loading={busy} /> : <T v="small">Online payment is not set up yet.</T>}
      <Btn title={`Wallet (${money(wallet)})`} icon="wallet" kind="soft" disabled={wallet < total} onPress={() => onPay('wallet')} loading={busy} style={{ marginTop: 10 }} />
      {wallet < total ? <Btn title="Add money to wallet" kind="ghost" onPress={() => { onClose(); router.push('/wallet'); }} /> : null}
    </Sheet>
  );
}
