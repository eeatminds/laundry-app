// Phone number -> code -> name. The same screens open both apps.

import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { patch, post } from './api';
import { Art } from './art';
import { useChangeServer } from './connect';
import { Rope } from './line';
import { Bob, useLoop } from './motion';
import { useAction, useSession } from './session';
import { C } from './theme';
import { Btn, Field, Notice, Row, Screen, T } from './ui';

export function LoginScreen({ name, line, dark }: { name: string; line: string; dark?: boolean }) {
  const inset = useSafeAreaInsets();
  const { app, login } = useSession();
  const { busy, run } = useAction();
  const changeServer = useChangeServer();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [demo, setDemo] = useState('');
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = () => run(async () => {
    const r = await post('/auth/otp', { phone });
    setDemo(r.demoCode || '');
    setSent(true);
    setCode('');
    setWait(30);
  });
  const verify = () => run(async () => login((await post('/auth/verify', { phone, code, app })).token));

  return (
    <Screen pad={false} bg={C.paper} dark>
      <View style={{ backgroundColor: dark ? C.ink : C.neel, paddingTop: inset.top + 26, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }}>
        <T v="display" color="#fff" style={{ marginHorizontal: 22, fontSize: 54, lineHeight: 58 }}>{name}</T>
        <T color={dark ? '#C6CCE4' : '#D8DEFF'} style={{ marginHorizontal: 22, marginTop: 4, fontSize: 18, lineHeight: 25 }}>{line}</T>
        {dark ? <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 20 }}><Bob by={3} ms={420}><Art name="rider" size={214} width={268} /></Bob></View> : <Laundry />}
      </View>
      <View style={{ padding: 20, paddingTop: 26 }}>
        {!sent ? (
          <>
            <Field label="Mobile number" keyboardType="phone-pad" autoComplete="tel" maxLength={14} value={phone} onChangeText={setPhone} placeholder="10-digit number" onSubmitEditing={send} />
            <Btn title="Send code" onPress={send} loading={Boolean(busy)} disabled={phone.replace(/\D/g, '').length < 10} />
            {changeServer ? <Btn title="Change server" kind="ghost" small onPress={changeServer} style={{ marginTop: 10 }} /> : null}
          </>
        ) : (
          <>
            {demo ? <Notice tone="amber" text={`Demo mode: your code is ${demo}`} /> : null}
            <Field label={`Code sent to ${phone}`} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} value={code} onChangeText={setCode} placeholder="6 digits" onSubmitEditing={verify} autoFocus />
            <Btn title="Log in" onPress={verify} loading={Boolean(busy)} disabled={code.length < 6} />
            <Row between style={{ marginTop: 8 }}>
              <Btn title="Change number" kind="ghost" small onPress={() => setSent(false)} />
              <Btn title={wait ? `Send again in ${wait}s` : 'Send again'} kind="ghost" small onPress={send} disabled={wait > 0} />
            </Row>
          </>
        )}
      </View>
    </Screen>
  );
}

export function NameScreen({ referral }: { referral: boolean }) {
  const { refreshMe, logout } = useSession();
  const { busy, run } = useAction();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const save = () => run(async () => {
    await patch('/me', { name, ...(code.trim() ? { referral: code } : {}) });
    await refreshMe();
  });
  return (
    <Screen title="Your name" bg={C.paper}>
      <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" placeholder="As on your ID" maxLength={60} />
      {referral ? <Field label="Referral code (optional)" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={8} hint="From a friend who already uses the app." /> : null}
      <Btn title="Continue" onPress={save} loading={Boolean(busy)} disabled={name.trim().length < 2} />
      <Btn title="Use another number" kind="ghost" onPress={logout} style={{ marginTop: 6 }} />
    </Screen>
  );
}
/** A washing line across the page, with clothes that move a little in the wind. */
function Laundry() {
  const v = useLoop(1900, { back: true });
  const hang = (name: string, size: number, i: number) => (
    <View key={name} style={{ width: 118, alignItems: 'center' }}>
      <Rope width={118} />
      <Animated.View style={{ marginTop: -13, zIndex: -1, transformOrigin: 'top', transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? ['3deg', '-2deg'] : ['-2deg', '3deg'] }) }] }}><Art name={name} size={size} /></Animated.View>
    </View>
  );
  return (
    <View aria-hidden style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginHorizontal: -40, height: 158 }}>
      {[['trousers', 104], ['tshirt', 108], ['dress', 112], ['uniform', 106], ['towels', 88]].map(([n, size], i) => hang(String(n), Number(size), i))}
    </View>
  );
}
