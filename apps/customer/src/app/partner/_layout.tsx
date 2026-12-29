import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { C } from '@laundry/shared';
import { NewOrder } from '../../new-order';
import { useApp } from '../../state';

/** Everything under /partner is for hotel and laundry owners. Opening it switches the app over. */
export default function PartnerLayout() {
  const { mode, setMode, shops } = useApp();
  useEffect(() => { if (mode !== 'partner') setMode('partner'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mode) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }} />
      {shops?.some((s) => s.status === 'approved') ? <NewOrder /> : null}
    </View>
  );
}
