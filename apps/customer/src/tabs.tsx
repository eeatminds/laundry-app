import { Tabs } from 'expo-router';
import { C, F, Icon, useTabBar } from '@laundry/shared';

/** One look for both tab bars (customer and shop). */
export const useTabScreen = () => ({
  headerShown: false,
  tabBarActiveTintColor: C.neel,
  tabBarInactiveTintColor: C.mute,
  tabBarLabelStyle: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 18 },
  tabBarStyle: useTabBar(),
  tabBarLabelPosition: 'below-icon',
} as const);
export const tab = (name: string, title: string, icon: string, badge?: number) => (
  <Tabs.Screen key={name} name={name} options={{ title, tabBarBadge: badge || undefined, tabBarBadgeStyle: { backgroundColor: C.marigold, color: C.ink, fontFamily: F.bold }, tabBarIcon: ({ color }) => <Icon name={icon} color={String(color)} size={23} /> }} />
);
