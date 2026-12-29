import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, C, Card, Empty, F, Icon, LaundryTag, Load, money, post, Row, Screen, Segments, Sheet, STAGE_LABEL, StatusBadge, T, useAction, useApi, useSession, Btn } from '@laundry/shared';
import { useApp } from '../../../state';
import { Checklist } from '../../../partner-setup';

const EMPTY: Record<string, [string, string]> = {
  new: ['No new orders', 'New bookings show up here. Accept them quickly, they are cancelled if you wait too long.'], pickup: ['Nothing on the way', 'Orders a driver is collecting for you.'],
  work: ['No clothes in the shop', 'Orders to weigh, wash and pack.'], ready: ['Nothing waiting', 'Finished orders waiting for a driver.'], done: ['No past orders', 'Delivered and cancelled orders.'],
};
export default function PartnerOrders() {
  const inset = useSafeAreaInsets();
  const { shop, shops, pickShop, reloadShops } = useApp();
  const { me } = useSession();
  const { run } = useAction();
  const [tab, setTab] = useState('new');
  const [picker, setPicker] = useState(false);
  const list = useApi(shop ? `/partner/${shop.id}/orders?tab=${tab}` : null, { poll: 15000 });
  const services = useApi<any[]>(shop && !['approved', 'pending'].includes(shop.status) ? `/partner/${shop.id}/services` : null);
  if (!shop) return null;
  const n = list.data?.counts || {};
  return (
    <Screen pad={false} tabs onRefresh={list.reload}>
      <View style={{ backgroundColor: C.ink, paddingTop: inset.top + 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }}>
        <Row between>
          <Pressable accessibilityRole="button" accessibilityLabel="Change outlet" onPress={() => setPicker(true)} style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}>
            <Row gap={8}><T v="title" color="#fff" lines={1} style={{ flexShrink: 1 }}>{shop.name}</T><Icon name="down" size={15} color="#fff" weight={2.6} /></Row>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me?.unread || 0} new`} onPress={() => router.push('/notifications')} hitSlop={8} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" color={me?.unread ? C.marigold : '#fff'} size={25} /></Pressable>
        </Row>
        {shop.status === 'approved' ? (
          <Row between style={{ marginTop: 6 }}>
            <View style={{ flex: 1 }}><T v="strong" color="#fff">{shop.accepting ? (shop.open ? 'Taking orders' : 'Closed now, bookings for later are open') : 'Orders are paused'}</T><T v="small" color="#C6CCE4">{shop.hours}</T></View>
            <Btn title={shop.accepting ? 'Pause' : 'Take orders'} small kind={shop.accepting ? 'soft' : 'gold'} onPress={() => run(async () => { await post(`/partner/${shop.id}/accepting`, { on: !shop.accepting }); await reloadShops(); })} />
          </Row>
        ) : null}
      </View>
      <View style={{ padding: 16, gap: 14 }}>
        <Checklist shop={shop} hasServices={Boolean(services.data?.length)} />
        <Segments value={tab} onChange={setTab} items={[{ id: 'new', label: 'New', count: n.new }, { id: 'pickup', label: 'Coming in', count: n.pickup }, { id: 'work', label: 'In shop', count: n.work }, { id: 'ready', label: 'Going back', count: n.ready }, { id: 'done', label: 'Past' }]} />
        <Load of={list}>{(d) => d.orders.length ? (
          <View>{d.orders.map((o: any) => (
            <Card key={o.id} onPress={() => router.push(`/partner/order/${o.id}`)} label={`Order ${o.code}`} style={o.status === 'placed' ? { borderWidth: 2, borderColor: C.marigold } : undefined}>
              <Row between><LaundryTag code={o.code} />{o.status === 'processing' ? <Badge text={STAGE_LABEL[o.stage]} tone="blue" /> : <StatusBadge status={o.status} />}</Row>
              <T v="strong" style={{ marginTop: 10 }}>{o.itemSummary}</T>
              <T v="small">{o.customer.name}, {o.customer.area}</T>
              <Row between style={{ marginTop: 8 }}>
                <T v="small" style={{ flex: 1 }}>{['placed', 'accepted'].includes(o.status) ? `Pickup: ${o.pickupLabel}` : ['delivered', 'cancelled'].includes(o.status) ? o.createdLabel : `Due ${o.returnLabel}`}</T>
                <T v="strong" style={{ fontFamily: F.bold }}>{money(o.earning)}</T>
              </Row>
              {o.express ? <View style={{ marginTop: 8 }}><Badge text="Express" tone="amber" /></View> : null}
            </Card>
          ))}</View>
        ) : <Empty icon="bag" title={EMPTY[tab][0]} text={EMPTY[tab][1]} />}</Load>
      </View>
      <Sheet open={picker} onClose={() => setPicker(false)} title="Your outlets">
        {shops?.map((s) => <Card key={s.id} label={s.name} onPress={() => { pickShop(s.id); setPicker(false); }} style={{ backgroundColor: s.id === shop.id ? C.neelSoft : C.mist }}><Row between><View style={{ flex: 1 }}><T v="strong">{s.name}</T><T v="small">{s.address || 'No address yet'}</T></View><Badge text={{ approved: 'Live', pending: 'In review', draft: 'Not sent', rejected: 'Fix needed', suspended: 'Paused' }[s.status as string] || s.status} tone={s.status === 'approved' ? 'green' : 'amber'} /></Row></Card>)}
        <Btn title="Add another outlet" icon="plus" onPress={() => { setPicker(false); router.push('/partner/new'); }} />
      </Sheet>
    </Screen>
  );
}
