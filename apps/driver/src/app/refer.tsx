import { View } from 'react-native';
import { Art, BRAND, Btn, C, Card, LaundryTag, money, Screen, share, T, useSession, useToast } from '@laundry/shared';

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
      <View style={{ backgroundColor: C.leaf, borderRadius: 26, padding: 22, alignItems: 'center', marginBottom: 12 }}>
        <Art name="rider" size={150} width={188} />
        <T v="display" center color="#fff" style={{ fontSize: 40, lineHeight: 44, marginTop: 10 }}>Earn {r ? money(r.bonus) : ''}</T>
      </View>
      <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
        <T center>For every friend who signs up as a driver with your code and finishes {r?.trips} trips.</T>
        <View style={{ marginVertical: 8 }}><LaundryTag code={me?.referralCode || ''} big /></View>
        <Btn title="Share my code" onPress={send} style={{ alignSelf: 'stretch' }} />
      </Card>
    </Screen>
  );
}
