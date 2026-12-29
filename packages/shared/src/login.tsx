// Phone number -> code -> name. The same screens open both apps.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { patch, post } from './api';
import { Icon } from './icons';
import { useAction, useSession } from './session';
import { C } from './theme';
import { Btn, Field, Notice, Row, Screen, T } from './ui';

export function LoginScreen({ name, line, dark }: { name: string; line: string; dark?: boolean }) {
  const inset = useSafeAreaInsets();
  const { app, login } = useSession();
  const { busy, run } = useAction();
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
    <Screen pad={false} bg={C.paper}>
      <View style={[s.hero, { paddingTop: inset.top + 44, backgroundColor: dark ? C.ink : C.neel }]}>
        {/* A care label: the four symbols your clothes go through. */}
        <Row gap={0} style={s.care}>
          {['hanger', 'wash', 'iron', 'bike'].map((i, n) => (
            <View key={i} style={[s.careCell, n < 3 && { borderRightWidth: 1.5, borderRightColor: '#CAD1E6' }]}><Icon name={i} size={30} color={dark ? C.ink : C.neel} /></View>
          ))}
        </Row>
        <T v="display" color="#fff" style={{ marginTop: 26, fontSize: 42, lineHeight: 46 }}>{name}</T>
        <T color={dark ? '#C6CCE4' : '#D8DEFF'} style={{ marginTop: 6, fontSize: 17 }}>{line}</T>
      </View>
      <View style={{ padding: 20, paddingTop: 26 }}>
        {!sent ? (
          <>
            <Field label="Mobile number" keyboardType="phone-pad" autoComplete="tel" maxLength={14} value={phone} onChangeText={setPhone} placeholder="10-digit number" onSubmitEditing={send} />
            <Btn title="Send code" onPress={send} loading={Boolean(busy)} disabled={phone.replace(/\D/g, '').length < 10} />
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
const s = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 34, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  care: { backgroundColor: '#fff', borderRadius: 10, alignSelf: 'flex-start', overflow: 'hidden' },
  careCell: { paddingHorizontal: 15, paddingVertical: 11 },
});
