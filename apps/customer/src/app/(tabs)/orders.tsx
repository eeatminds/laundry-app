import { router } from 'expo-router';
import { Empty, Load, Screen, Skeleton, T, useApi } from '@laundry/shared';
import { Dock, OrderRow } from '../../parts';

export default function Orders() {
  const list = useApi<any[]>('/orders');
  return (
    <Screen title="Your orders" tabs onRefresh={list.reload} over={<Dock />}>
      <Load of={list} wait={<Skeleton rows={4} height={140} />}>{(rows) => {
        const active = rows.filter((o: any) => o.active);
        const past = rows.filter((o: any) => !o.active);
        if (!rows.length) return <Empty icon="bag" art="bag" title="No orders yet" text="Book your first pickup and follow it here." action="Find a shop" onAction={() => router.navigate('/')} />;
        return (
          <>
            {active.length ? <T v="head" style={{ marginBottom: 10 }}>Running</T> : null}
            {active.map((o: any) => <OrderRow key={o.id} o={o} />)}
            {past.length ? <T v="head" style={{ marginVertical: 10 }}>Past</T> : null}
            {past.map((o: any) => <OrderRow key={o.id} o={o} />)}
          </>
        );
      }}</Load>
    </Screen>
  );
}
