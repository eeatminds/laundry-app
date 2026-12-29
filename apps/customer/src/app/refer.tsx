import { BRAND, Btn, C, Card, LaundryTag, money, Screen, share, T, useSession, useToast } from '@laundry/shared';
import { View } from 'react-native';

export default function Refer() {
  const { me, config } = useSession();
  const toast = useToast();
  const reward = config ? money(config.referralReward) : '';
  const send = async () => {
    const r = await share(`Use my code ${me.referralCode} on ${BRAND.name} and we both get ${reward} after your first laundry order.`);
    if (r === 'copied') toast('Message copied. Paste it to a friend.');
    if (r === 'failed') toast(`Your code is ${me.referralCode}`);
  };
  return (
    <Screen title="Refer a friend" back="/account">
      <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 12 }}>
        <T v="title" center>You both get {reward}</T>
        <T v="small" center>It goes to both wallets after your friend's first order is delivered.</T>
        <View style={{ marginVertical: 8 }}><LaundryTag code={me?.referralCode || ''} big /></View>
        <Btn title="Share my code" onPress={send} style={{ alignSelf: 'stretch' }} />
        <T v="small" color={C.mute} center>Your friend enters the code while signing up.</T>
      </Card>
    </Screen>
  );
}
