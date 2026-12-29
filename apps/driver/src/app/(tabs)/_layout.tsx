import { Tabs } from 'expo-router';
import { C, F, Icon, useTabBar } from '@laundry/shared';
import { useDriver } from '../../driver-state';
import { Onboarding } from '../../onboarding';

const TABS = [['index', 'Home', 'home'], ['trips', 'Trips', 'list'], ['earnings', 'Earnings', 'wallet'], ['account', 'Account', 'user']];
export default function DriverTabs() {
  const { home } = useDriver();
  const bar = useTabBar();
  if (home.driver.status !== 'approved') return <Onboarding />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.ink, tabBarInactiveTintColor: C.mute, tabBarLabelStyle: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 18 }, tabBarStyle: bar, tabBarLabelPosition: 'below-icon' }}>
      {TABS.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color, focused }) => <Icon name={icon} color={String(color)} size={23} weight={focused ? 2.3 : 1.8} /> }} />)}
    </Tabs>
  );
}
