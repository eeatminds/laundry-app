import { Tabs } from 'expo-router';
import { Loading } from '@laundry/shared';
import { useApp } from '../../../state';
import { tab, useTabScreen } from '../../../tabs';
import { SetupStart } from '../../../partner-setup';

export default function PartnerTabs() {
  const { shops } = useApp();
  const look = useTabScreen();
  if (!shops) return <Loading />;
  if (!shops.length) return <SetupStart />;
  return (
    <Tabs screenOptions={look}>
      {tab('index', 'Orders', 'bag')}
      {tab('services', 'Prices', 'tag')}
      {tab('earnings', 'Earnings', 'chart')}
      {tab('shop', 'Shop', 'shop')}
    </Tabs>
  );
}
