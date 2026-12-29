import { useState } from 'react';
import { ApiError, Btn, Card, del, Field, money, patch, Screen, T, useAction, useAsk, useSession, useToast } from '@laundry/shared';

export default function Profile() {
  const { me, refreshMe, logout } = useSession();
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const [name, setName] = useState(me?.name || '');
  const [email, setEmail] = useState(me?.email || '');
  const [code, setCode] = useState('');
  const save = () => run(async () => {
    await patch('/me', { name, email, ...(code.trim() ? { referral: code } : {}) });
    await refreshMe();
    setCode('');
    toast('Saved');
  }, 'save');
  const remove = () => run(async () => {
    if (!(await ask({ title: 'Delete your account?', body: 'Your name, phone, addresses, shops and documents are removed for good.', yes: 'Delete', danger: true }))) return;
    try { await del('/me'); } catch (e) {
      if ((e as ApiError).code !== 'wallet') throw e;
      if (!(await ask({ title: `Give up ${money(me.wallet)}?`, body: 'You still have money in your wallet. It cannot be brought back after the account is deleted.', yes: 'Give up and delete', danger: true }))) return;
      await del('/me', { giveUpWallet: true });
    }
    await logout();
  }, 'delete');
  return (
    <Screen title="Your profile" back="/account">
      <Card>
        <Field label="Full name" value={name} onChangeText={setName} maxLength={60} />
        <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
        <Field label="Friend's referral code (optional)" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={8} hint="Only before your first order." />
        <Btn title="Save" onPress={save} loading={busy === 'save'} disabled={name.trim().length < 2} />
      </Card>
      <T v="small" center>Phone: +91 {me?.phone}</T>
      <Btn title="Delete my account" kind="danger" onPress={remove} loading={busy === 'delete'} style={{ marginTop: 24 }} />
    </Screen>
  );
}
