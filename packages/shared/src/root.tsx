// Outer frame of both apps: fonts, messages, session, and a phone-width column on big screens.

import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServerGate } from './connect';
import { FeedbackProvider } from './feedback';
import { onPushTap } from './push';
import { AppKind, SessionProvider } from './session';
import { C, MAX_WIDTH } from './theme';

export function Root({ app, children }: { app: AppKind; children: ReactNode }) {
  const [loaded, error] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold });
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    onPushTap((link) => router.push(link as any)).then((f) => { if (gone) f(); else stop = f; });
    return () => { gone = true; stop(); };
  }, []);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: '#D8DEEF', alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, backgroundColor: C.mist, overflow: 'hidden' }}>
          <FeedbackProvider><ServerGate><SessionProvider app={app}>{children}</SessionProvider></ServerGate></FeedbackProvider>
        </View>
      </View>
    </SafeAreaProvider>
  );
}
