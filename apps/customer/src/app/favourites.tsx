import { router } from 'expo-router';
import { Empty, Load, Screen, useApi } from '@laundry/shared';
import { ShopRow } from '../parts';

export default function Favourites() {
  const list = useApi<any[]>('/favourites');
  return (
    <Screen title="Favourite shops" back="/account" onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? rows.map((s: any) => <ShopRow key={s.id} s={s} />) : <Empty icon="heart" art="shirt" title="No favourites yet" text="Tap the heart on a shop to keep it here." action="Find a shop" onAction={() => router.dismissTo('/')} />}</Load>
    </Screen>
  );
}
