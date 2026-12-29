import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Art, Btn, C, dealBig, dealSmall, Empty, F, Icon, LaundryTag, Load, Rope, Row, Screen, Skeleton, T, useApi, useSession } from '@laundry/shared';
import { Dock } from '../../parts';

const CLOTH = [['#FFE3A3', '#3A2500', '#6B4600'], ['#D9F3EC', '#063B2B', '#0F5F46'], ['#FFDDE2', '#4E0F1D', '#8F1C33'], ['#DDE4FF', '#101C78', '#2B3A9E']];

export default function Offers() {
  const list = useApi<any[]>('/offers');
  const { me } = useSession();
  return (
    <Screen title="Offers" tabs onRefresh={list.reload} over={<Dock />}>
      <Pressable accessibilityRole="button" accessibilityLabel="Plus membership" onPress={() => router.push('/plus')} style={{ backgroundColor: C.ink, borderRadius: 24, padding: 20, paddingRight: 128, overflow: 'hidden', minHeight: 156 }}>
        <T v="display" color={C.marigold} style={{ fontSize: 29, lineHeight: 32 }}>Plus</T>
        <T color="#D5DAEE" style={{ marginTop: 4, marginBottom: 14 }}>{me?.memberUntil ? `On until ${me.memberUntilLabel}. Pickup and delivery are free.` : 'Free pickup and delivery on every bigger order.'}</T>
        <Row gap={6}><T v="strong" color="#fff" style={{ fontFamily: F.bold }}>See Plus</T><Icon name="next" size={14} color="#fff" weight={3} /></Row>
        <View style={{ position: 'absolute', right: -8, bottom: 6 }}><Art name="rider" size={122} width={146} /></View>
      </Pressable>
      <Load of={list} wait={<Skeleton rows={3} height={150} style={{ marginTop: 16 }} />}>{(rows) => rows.length ? rows.map((c: any, i: number) => {
        const [bg, ink, soft] = CLOTH[i % 4];
        return (
          <View key={c.id} style={{ marginTop: 14 }}>
            <View style={{ alignItems: 'center', marginHorizontal: -16 }}><Rope width={480} color="#A9B4DD" pegs={false} /></View>
            <View style={{ marginTop: -29, alignItems: 'stretch' }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 30, zIndex: 1 }}><Peg turn={-5} /><Peg turn={5} /></View>
              <View style={{ marginTop: -13, backgroundColor: bg, borderRadius: 20, padding: 18, paddingTop: 22, transform: [{ rotate: i % 2 ? '0.5deg' : '-0.5deg' }] }}>
                <Row gap={12} style={{ alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}><T v="display" color={ink} style={{ fontSize: 32, lineHeight: 35 }}>{dealBig(c)}</T><T v="strong" color={soft}>{dealSmall(c)}{c.firstOrder ? ', first order only' : ''}</T></View>
                  <Art name={c.kind === 'delivery' ? 'rider' : ['ticket', 'shirt', 'dress', 'fold'][i % 4]} size={74} width={80} />
                </Row>
                <Row between style={{ marginTop: 14 }}><LaundryTag code={c.code} big />{c.shopId ? <Btn title={`Go to ${c.shopName}`} small kind="soft" onPress={() => router.push(`/shop/${c.shopId}`)} style={{ backgroundColor: '#fff', flexShrink: 1 }} /> : <T v="small" color={soft}>At every shop</T>}</Row>
              </View>
            </View>
          </View>
        );
      }) : <Empty icon="tag" art="ticket" title="No offers right now" text="Check again soon." />}</Load>
    </Screen>
  );
}
const Peg = ({ turn }: { turn: number }) => <View style={{ width: 11, height: 27, borderRadius: 3, backgroundColor: '#E9B872', borderLeftWidth: 4.5, borderRightWidth: 4.5, borderColor: '#E9B872', transform: [{ rotate: `${turn}deg` }] }}><View style={{ flex: 1, backgroundColor: '#A9712B' }} /></View>;
