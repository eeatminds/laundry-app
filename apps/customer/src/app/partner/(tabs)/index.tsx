import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Art, Badge, Btn, C, Card, Empty, F, Icon, LaundryTag, Load, money, plural, post, Row, Screen, Segments, Sheet, Skeleton, STAGE_LABEL, StatusBadge, Switch, T, useAction, useApi, useSession, useToast,
} from '@laundry/shared';
import { useApp } from '../../../state';
import { Checklist } from '../../../partner-setup';

const EMPTY: Record<string, [string, string, string]> = {
  new: ['No new orders', 'Your phone rings when one comes in.', 'bag'], pickup: ['Nothing on the way', 'Orders a driver is collecting for you.', 'rider'],
  work: ['No clothes in the shop', 'Orders to weigh, wash and pack.', 'washer'], ready: ['Nothing waiting', 'Finished orders waiting for a driver.', 'fold'], done: ['No past orders', 'Delivered and cancelled orders.', 'calendar'],
};
const STAGES = Object.keys(STAGE_LABEL);

export default function PartnerOrders() {
  const inset = useSafeAreaInsets();
  const { shop, shops, pickShop, reloadShops } = useApp();
  const { me } = useSession();
  const { run } = useAction();
  const [tab, setTab] = useState('new');
  const [chosen, setChosen] = useState(false);
  const [picker, setPicker] = useState(false);
  const list = useApi(shop ? `/partner/${shop.id}/orders?tab=${tab}` : null, { poll: 15000 });
  const services = useApi<any[]>(shop && !['approved', 'pending'].includes(shop.status) ? `/partner/${shop.id}/services` : null);
  const n = list.data?.counts;
  // Until the owner taps a tab, show the one that needs them most.
  useEffect(() => { if (n && !chosen) setTab(n.new ? 'new' : n.work ? 'work' : n.ready ? 'ready' : n.pickup ? 'pickup' : 'new'); }, [n, chosen]);
  if (!shop) return null;
  const live = shop.status === 'approved';
  const day = list.data?.today;
  return (
    <Screen pad={false} tabs dark onRefresh={list.reload}>
      <View style={{ backgroundColor: C.ink, paddingTop: inset.top + 10, paddingHorizontal: 16, paddingBottom: live ? 84 : 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <Row between>
          <Pressable accessibilityRole="button" accessibilityLabel="Change outlet" onPress={() => setPicker(true)} style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}>
            <Row gap={8}><T v="title" color="#fff" lines={1} style={{ flexShrink: 1 }}>{shop.name}</T><Icon name="down" size={15} color="#fff" weight={2.6} /></Row>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" color={me?.unread ? C.marigold : '#fff'} size={25} /></Pressable>
        </Row>
        {live ? (
          <Row between style={{ marginTop: 10, backgroundColor: shop.accepting ? '#17423A' : '#4A2230', borderRadius: 16, paddingVertical: 11, paddingHorizontal: 14 }}>
            <View style={{ flex: 1 }}><T v="strong" color="#fff" style={{ fontFamily: F.bold }}>{shop.accepting ? (shop.open ? 'Taking orders' : 'Closed now, bookings for later are open') : 'Orders are paused'}</T><T v="small" color="#D5DAEE">{shop.hours}</T></View>
            <Switch label="Take orders" on={shop.accepting} onChange={(on) => run(async () => { await post(`/partner/${shop.id}/accepting`, { on }); await reloadShops(); })} />
          </Row>
        ) : null}
      </View>
      {live ? (
        <View style={{ marginTop: -66, paddingHorizontal: 16 }}>
          <Card style={{ boxShadow: '0 4px 18px rgba(19,26,58,0.12)' }}>
            <Row gap={0}>
              {[['Orders today', String(day?.orders ?? '–')], ['Earned today', day ? money(day.earned) : '–'], ['Cancelled', String(day?.cancelled ?? '–')]].map(([l, v], i) => (
                <View key={l} style={{ flex: i === 1 ? 1.3 : 1, paddingLeft: i ? 14 : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.line }}><T v="title" lines={1}>{v}</T><T v="small" style={{ fontSize: 13.5 }}>{l}</T></View>
              ))}
            </Row>
          </Card>
          <Row gap={8} style={{ alignItems: 'flex-start' }}>
            {[['shakehands', shop.kind === 'hotel' ? 'Laundries' : 'Hotels', '/partner/links'], ['ticket', 'Offers', '/partner/coupons'], ['megaphone', 'Top spot', '/partner/ads'], ['medal', 'Reviews', '/partner/reviews']].map(([art, title, to]) => (
              <Pressable key={to} accessibilityRole="button" accessibilityLabel={title} onPress={() => router.push(to as any)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 5, backgroundColor: C.paper, borderRadius: 18, paddingVertical: 11, opacity: pressed ? 0.75 : 1 })}>
                <Art name={art} size={40} /><T v="small" color={C.ink} style={{ fontFamily: F.semi, fontSize: 13.5 }}>{title}</T>
              </Pressable>
            ))}
          </Row>
        </View>
      ) : null}
      <View style={{ padding: 16, gap: 14 }}>
        <Checklist shop={shop} hasServices={Boolean(services.data?.length)} />
        <Segments value={tab} onChange={(t) => { setChosen(true); setTab(t); }} items={[{ id: 'new', label: 'New', count: n?.new }, { id: 'pickup', label: 'Coming in', count: n?.pickup }, { id: 'work', label: 'In shop', count: n?.work }, { id: 'ready', label: 'Going back', count: n?.ready }, { id: 'done', label: 'Past' }]} />
        <Load of={list} wait={<Skeleton rows={2} height={150} />}>{(d) => d.orders.length ? <View>{d.orders.map((o: any) => <OrderCard key={o.id} o={o} reload={list.reload} acceptMinutes={d.acceptMinutes} />)}</View>
          : <Empty icon="bag" art={EMPTY[tab][2]} title={EMPTY[tab][0]} text={EMPTY[tab][1]} />}</Load>
      </View>
      <Sheet open={picker} onClose={() => setPicker(false)} title="Your outlets">
        {shops?.map((s) => <Card key={s.id} label={s.name} onPress={() => { pickShop(s.id); setChosen(false); setPicker(false); }} style={{ backgroundColor: s.id === shop.id ? C.neelSoft : C.mist }}><Row between><View style={{ flex: 1 }}><T v="strong">{s.name}</T><T v="small">{s.address || 'No address yet'}</T></View><Badge text={{ approved: 'Live', pending: 'In review', draft: 'Not sent', rejected: 'Fix needed', suspended: 'Paused' }[s.status as string] || s.status} tone={s.status === 'approved' ? 'green' : 'amber'} /></Row></Card>)}
        <Btn title="Add another outlet" icon="plus" onPress={() => { setPicker(false); router.push('/partner/new'); }} />
      </Sheet>
    </Screen>
  );
}

/** One order with its next step as a button, so most work needs no second page. */
function OrderCard({ o, reload, acceptMinutes }: { o: any; reload: () => Promise<any>; acceptMinutes: number }) {
  const { busy, run } = useAction();
  const toast = useToast();
  const act = (path: string, body: any, done: string) => run(async () => { await post(`/partner/order/${o.id}/${path}`, body); await reload(); toast(done); }, path);
  const open = () => router.push(`/partner/order/${o.id}`);
  const next = STAGES[STAGES.indexOf(o.stage) + 1];
  const over = ['delivered', 'cancelled'].includes(o.status);
  const driver = o.trip?.driver;
  return (
    <Card onPress={open} label={`Order ${o.code}`} style={o.status === 'placed' ? { borderWidth: 2, borderColor: C.marigold } : undefined}>
      <Row between><LaundryTag code={o.code} /><Row gap={6}>{o.express ? <Badge text="Express" tone="amber" /> : null}{o.status === 'processing' ? <Badge text={STAGE_LABEL[o.stage]} tone="blue" /> : <StatusBadge status={o.status} />}</Row></Row>
      <T v="strong" style={{ marginTop: 10 }}>{o.itemSummary}</T>
      <T v="small">{o.from ? `From ${o.from.name}` : `${o.customer.name}, ${o.customer.area}`}{o.washedBy && !o.from ? ` · washed by ${o.washedBy.name}` : ''}</T>
      <Row between style={{ marginTop: 8 }}>
        <T v="small" style={{ flex: 1 }}>{['placed', 'accepted'].includes(o.status) ? `Pickup: ${o.pickupLabel}` : over ? o.createdLabel : `Return: ${o.returnLabel}`}</T>
        <T v="strong" style={{ fontFamily: F.bold }}>{money(o.earning)}</T>
      </Row>
      {o.status === 'placed' && o.canDecide ? <Btn title={`Accept (${plural(Math.max(0, acceptMinutes - o.waitingMin), 'min', 'min')} left)`} kind="gold" onPress={() => act('accept', {}, 'Accepted. We will send a driver.')} loading={busy === 'accept'} style={{ marginTop: 12 }} /> : null}
      {o.status === 'at_shop' && o.canWork ? <Btn title="Weigh and count" onPress={open} style={{ marginTop: 12 }} /> : null}
      {o.status === 'processing' && o.canWork ? (
        <Row style={{ marginTop: 12 }} gap={8}>
          {next ? <Btn title={`Now ${STAGE_LABEL[next].toLowerCase()}`} kind="soft" onPress={() => act('stage', { stage: next }, `Customer sees: ${STAGE_LABEL[next]}`)} loading={busy === 'stage'} style={{ flex: 1 }} /> : null}
          <Btn title="Mark ready" onPress={() => act('ready', {}, 'We are finding a driver for the return.')} loading={busy === 'ready'} style={{ flex: 1 }} />
        </Row>
      ) : null}
      {driver && ['accepted', 'picked_up', 'ready', 'out_for_delivery'].includes(o.status) ? <Row style={{ marginTop: 12, backgroundColor: C.mist, borderRadius: 12, padding: 10 }}><Icon name="bike" size={19} color={C.neel} /><T v="small" color={C.ink} style={{ flex: 1, fontFamily: F.semi }}>{driver.name}{driver.etaMin && driver.heading === 'shop' ? ` reaches you in ${driver.etaMin} min` : ' is on it'}</T></Row> : null}
    </Card>
  );
}
