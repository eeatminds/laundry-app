import { Stack } from 'expo-router';
import { View } from 'react-native';
import { BRAND, Btn, C, Icon, Loading, LoginScreen, NameScreen, Root, Screen, T, useSession, Card } from '@laundry/shared';
import { AppState, useApp } from '../state';

export default function Layout() {
  return <Root app="customer"><Gate /></Root>;
}
function Gate() {
  const { ready, token, me } = useSession();
  if (!ready) return <Loading />;
  if (!token) return <LoginScreen name={BRAND.name} line={BRAND.tagline} />;
  if (me && !me.name) return <NameScreen referral />;
  return <AppState><Pages /></AppState>;
}
function Pages() {
  const { mode, modeReady } = useApp();
  if (!modeReady) return <Loading />;
  if (!mode) return <ChooseMode />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }} />;
}
function ChooseMode() {
  const { setMode } = useApp();
  const { logout } = useSession();
  const option = (icon: string, title: string, text: string, m: 'customer' | 'partner') => (
    <Card onPress={() => setMode(m)} label={title} style={{ flexDirection: 'row', gap: 16, alignItems: 'center', paddingVertical: 22 }}>
      <View style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: C.neelSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={32} color={C.neel} /></View>
      <View style={{ flex: 1 }}><T v="head">{title}</T><T v="small">{text}</T></View>
      <Icon name="next" size={18} color={C.mute} />
    </Card>
  );
  return (
    <Screen title="How will you use the app?">
      {option('hanger', 'I need laundry done', 'Compare hotels and laundries near you, and book a pickup.', 'customer')}
      {option('shop', 'I run a hotel or laundry', 'List your services, set your own prices and get orders.', 'partner')}
      <T v="small" center style={{ marginTop: 6 }}>You can switch at any time from your account.</T>
      <Btn title="Log out" kind="ghost" onPress={logout} style={{ marginTop: 8 }} />
    </Screen>
  );
}
