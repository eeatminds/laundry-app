// Only in a test app on a phone: asks where the server is, and remembers it.

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { View } from 'react-native';
import { asksServer, cleanAddress, loadServer, reaches, saveServer, server } from './api';
import { Art } from './art';
import { useAction } from './session';
import { C } from './theme';
import { Btn, Field, Loading, Notice, Screen, T } from './ui';

const Ctx = createContext<(() => void) | null>(null);
/** Opens the address screen again. Null when the address is part of the app. */
export const useChangeServer = () => useContext(Ctx);

export function ServerGate({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<'wait' | 'ask' | 'lost' | 'ok'>(asksServer ? 'wait' : 'ok');
  useEffect(() => {
    if (!asksServer) return;
    loadServer().then(async (a) => setStep(!a ? 'ask' : (await reaches(a)) ? 'ok' : 'lost'));
  }, []);
  if (step === 'wait') return <Loading />;
  if (step !== 'ok') return <Connect lost={step === 'lost'} onDone={() => setStep('ok')} />;
  return <Ctx.Provider value={asksServer ? () => setStep('ask') : null}>{children}</Ctx.Provider>;
}

function Connect({ lost, onDone }: { lost: boolean; onDone: () => void }) {
  const { busy, run } = useAction();
  const [typed, setTyped] = useState(server().replace(/^http:\/\//, ''));
  const [error, setError] = useState(lost ? 'The server did not answer. Check that it is running, and that the address has not changed.' : '');
  const connect = () => run(async () => {
    setError('');
    const address = cleanAddress(typed);
    if (/\/\/(localhost|127\.)/.test(address)) return setError('"localhost" works only on the computer itself. Type the "Phone" address from the server window.');
    if (!(await reaches(address))) return setError(`Nothing answered at ${address}. Is the phone on the same Wi-Fi as the computer? Did you allow Node.js in the Windows firewall message?`);
    await saveServer(address);
    onDone();
  });
  return (
    <Screen title="Connect to your server" bg={C.paper}>
      <View style={{ alignItems: 'center', marginVertical: 14 }}><Art name="shakehands" size={120} /></View>
      <T style={{ marginBottom: 18 }}>Start the laundry server on your computer. Its window shows a line that starts with "Phone". Type that address here.</T>
      {error ? <Notice tone="red" text={error} /> : null}
      <Field label="Server address" value={typed} onChangeText={setTyped} placeholder="192.168.1.5:4000" autoCapitalize="none" autoCorrect={false} keyboardType="url" onSubmitEditing={connect} />
      <Btn title="Connect" onPress={connect} loading={Boolean(busy)} disabled={!typed.trim()} />
    </Screen>
  );
}
