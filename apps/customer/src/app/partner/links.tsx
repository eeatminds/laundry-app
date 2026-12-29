// A hotel can take orders and let a local laundry wash them. Both agree on a share first.

import { useState } from 'react';
import { View } from 'react-native';
import { Art, Badge, Btn, C, Card, Chip, Cover, Empty, Load, post, RatePill, Row, Screen, Sheet, T, call, useAction, useApi, useAsk, useToast } from '@laundry/shared';
import { NoShop } from '../../partner-setup';
import { useApp } from '../../state';

export default function Links() {
  const { shop } = useApp();
  const list = useApi(shop ? `/partner/${shop.id}/links` : null);
  const { busy, run } = useAction();
  const ask = useAsk();
  const toast = useToast();
  const [invite, setInvite] = useState<any>(null);
  const [share, setShare] = useState(65);
  if (!shop) return <NoShop />;
  const hotel = shop.kind === 'hotel';
  const answer = (x: any, what: 'accept' | 'end') => run(async () => {
    if (what === 'end' && !(await ask({ title: `Stop working with ${x.name}?`, body: 'Orders already given to the laundry stay as they are.', yes: 'Stop', danger: true }))) return;
    list.setData(await post(`/partner/${shop.id}/links/${x.id}/${what}`));
    if (what === 'accept') toast(`You now wash for ${x.name}`);
  }, `${what}${x.id}`);
  return (
    <Screen title={hotel ? 'Partner laundries' : 'Hotels you wash for'} back="/partner" onRefresh={list.reload}>
      <View style={{ backgroundColor: C.teal, borderRadius: 26, padding: 20, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}><T v="title" color="#fff" style={{ fontSize: 25, lineHeight: 29 }}>{hotel ? 'Take more orders than you can wash' : 'Get steady work from hotels'}</T><T color="#C9ECE8" style={{ marginTop: 6 }}>{hotel ? 'Give an order to a partner laundry when you accept it. The driver goes straight to them and you keep your share.' : 'A hotel sends you its orders. The driver brings the clothes to you, and your share is added to your earnings.'}</T></View>
        <Art name="shakehands" size={92} />
      </View>
      <Load of={list}>{(d) => (
        <>
          {d.links.map((x: any) => (
            <Card key={x.id}>
              <Row between><View style={{ flex: 1 }}><T v="head">{x.name}</T><T v="small">{x.address}{x.km != null ? ` · ${x.km} km` : ''}</T></View><Badge text={x.status === 'active' ? 'Working together' : hotel ? 'Waiting for an answer' : 'New invite'} tone={x.status === 'active' ? 'green' : 'amber'} /></Row>
              <Row between style={{ backgroundColor: C.mist, borderRadius: 14, padding: 12, marginTop: 12 }}><T v="small">{hotel ? 'Laundry gets' : 'You get'}</T><T v="head">{x.share}% of the earning</T></Row>
              <Row style={{ marginTop: 12 }}>
                {!hotel && x.status === 'invited' ? <Btn title="Accept" small loading={busy === `accept${x.id}`} onPress={() => answer(x, 'accept')} style={{ flex: 1 }} /> : <Btn title="Call" small kind="soft" icon="phone" onPress={() => call(x.phone)} style={{ flex: 1 }} />}
                <Btn title={x.status === 'active' ? 'Stop' : hotel ? 'Take back' : 'Decline'} small kind="ghost" onPress={() => answer(x, 'end')} style={{ flex: 1 }} />
              </Row>
            </Card>
          ))}
          {!d.links.length && !hotel ? <Empty icon="handshake" art="uniform" title="No hotels yet" text="Hotels near you can find your laundry and invite you. You get a message when they do." /> : null}
          {hotel && shop.status !== 'approved' ? <T v="small" center>You can invite laundries once your hotel is live.</T> : null}
          {hotel && d.nearby.length ? <T v="head" style={{ marginTop: 10, marginBottom: 10 }}>Laundries near you</T> : null}
          {d.nearby.map((x: any) => (
            <Card key={x.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10 }}>
              <View style={{ width: 70, height: 70, borderRadius: 14, overflow: 'hidden' }}><Cover shop={x} height={70} /></View>
              <View style={{ flex: 1 }}><T v="strong" lines={1}>{x.name}</T><Row gap={7}><RatePill rating={x.rating} /><T v="small">{x.km} km</T></Row></View>
              <Btn title="Invite" small kind="soft" disabled={shop.status !== 'approved'} onPress={() => setInvite(x)} />
            </Card>
          ))}
          {hotel && !d.nearby.length && !d.links.length ? <Empty icon="handshake" art="washer" title="No laundries near you yet" text="When a laundry near your hotel joins, you can invite it here." /> : null}
        </>
      )}</Load>
      <Sheet open={Boolean(invite)} onClose={() => setInvite(null)} title={`Invite ${invite?.name || ''}`}>
        <T style={{ marginBottom: 14 }}>How much of your earning on each order goes to them?</T>
        <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 14 }}>{[50, 60, 65, 70, 80].map((n) => <Chip key={n} title={`${n}%`} on={share === n} onPress={() => setShare(n)} />)}</Row>
        <View style={{ backgroundColor: C.mist, borderRadius: 14, padding: 14, marginBottom: 16 }}><T v="small">Example: you earn ₹500 on an order</T><T v="strong">They get ₹{share * 5}, you keep ₹{500 - share * 5}</T></View>
        <Btn title="Send invite" loading={busy === 'invite'} onPress={() => run(async () => { list.setData(await post(`/partner/${shop.id}/links`, { laundryId: invite.id, share })); setInvite(null); toast('Invite sent'); }, 'invite')} />
      </Sheet>
    </Screen>
  );
}
