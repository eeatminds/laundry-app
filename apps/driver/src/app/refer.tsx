import { View } from 'react-native';
import { BRAND, Btn, Card, LaundryTag, money, Screen, share, T, useSession, useToast } from '@laundry/shared';

export default function Refer() {
  const { me, config } = useSession();
  const toast = useToast();
  const r = config?.driverReferral;
  const send = async () => {
    const done = await share(`Drive with ${BRAND.driverName}. Enter my code ${me.referralCode} when you sign up.`);
    if (done === 'copied') toast('Message copied. Paste it to a friend.');
    if (done === 'failed') toast(`Your code is ${me.referralCode}`);
  };
  return (
    <Screen title="Bring a friend" back="/account">
      <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 12 }}>
        <T v="title" center>Earn {r ? money(r.bonus) : ''}</T>
        <T v="small" center>For every friend who signs up as a driver with your code and finishes {r?.trips} trips.</T>
        <View style={{ marginVertical: 8 }}><LaundryTag code={me?.referralCode || ''} big /></View>
        <Btn title="Share my code" onPress={send} style={{ alignSelf: 'stretch' }} />
      </Card>
    </Screen>
  );
}
