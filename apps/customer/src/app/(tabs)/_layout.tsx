import { Redirect, Tabs } from 'expo-router';
import { useApp } from '../../state';
import { tab, useTabScreen } from '../../tabs';

export default function CustomerTabs() {
  const { mode } = useApp();
  const look = useTabScreen();
  if (mode === 'partner') return <Redirect href="/partner" />;
  return (
    <Tabs screenOptions={look}>
      {tab('index', 'Home', 'home')}
      {tab('orders', 'Orders', 'bag')}
      {tab('offers', 'Offers', 'tag')}
      {tab('account', 'Account', 'user')}
    </Tabs>
  );
}
