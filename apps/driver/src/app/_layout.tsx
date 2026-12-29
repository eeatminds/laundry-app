import { Stack } from 'expo-router';
import { BRAND, C, Empty, Loading, LoginScreen, NameScreen, Root, useSession } from '@laundry/shared';
import { DriverState, useDriver } from '../driver-state';
import { OfferSheet } from '../offer';

export default function Layout() {
  return <Root app="driver"><Gate /></Root>;
}
function Gate() {
  const { ready, token, me } = useSession();
  if (!ready) return <Loading />;
  if (!token) return <LoginScreen name={BRAND.driverName} line="Pick up laundry. Earn on every trip." dark />;
  if (me && !me.name) return <NameScreen referral />;
  return <DriverState><Pages /></DriverState>;
}
function Pages() {
  const { home, error, reload } = useDriver();
  if (!home) return error ? <Empty icon="help" title="This did not load" text={error} action="Try again" onAction={reload} /> : <Loading />;
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }} />
      <OfferSheet />
    </>
  );
}
