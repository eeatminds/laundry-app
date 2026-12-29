import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { C } from '@laundry/shared';
import { useApp } from '../../state';

/** Everything under /partner is for hotel and laundry owners. Opening it switches the app over. */
export default function PartnerLayout() {
  const { mode, setMode } = useApp();
  useEffect(() => { if (mode !== 'partner') setMode('partner'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mode) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }} />;
}
