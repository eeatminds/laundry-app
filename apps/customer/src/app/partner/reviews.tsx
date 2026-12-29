import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, Card, C, Empty, Field, Load, post, Row, Screen, Segments, Stars, T, useAction, useApi } from '@laundry/shared';
import { useApp } from '../../state';

export default function Reviews() {
  const { shop } = useApp();
  const list = useApi(shop ? `/partner/${shop.id}/reviews` : null);
  const { busy, run } = useAction();
  const [tab, setTab] = useState('reviews');
  const [open, setOpen] = useState(0);
  const [text, setText] = useState('');
  return (
    <Screen title="Reviews and complaints" back="/partner/shop" onRefresh={list.reload}>
      <Load of={list}>{(d) => (
        <>
          <Card><Row gap={14}><T v="display">{d.rating ? d.rating.toFixed(1) : '–'}</T><View><Stars value={Math.round(d.rating || 0)} /><T v="small">{d.count} ratings</T></View></Row></Card>
          <View style={{ marginBottom: 14 }}><Segments value={tab} onChange={setTab} items={[{ id: 'reviews', label: 'Reviews' }, { id: 'complaints', label: 'Complaints', count: d.complaints.length }]} /></View>
          {tab === 'reviews' ? (d.reviews.length ? d.reviews.map((r: any) => (
            <Card key={r.id}>
              <Row between><T v="strong">{r.name}</T><Stars value={r.stars} size={15} /></Row>
              <T v="small">{r.code}</T>
              {r.comment ? <T style={{ marginTop: 6 }}>{r.comment}</T> : null}
              {r.reply ? <T v="small" color={C.ink} style={{ marginTop: 8 }}>You: {r.reply}</T> : open === r.id ? (
                <View style={{ marginTop: 10 }}><Field label="Your reply" value={text} onChangeText={setText} maxLength={500} multiline /><Btn title="Post reply" small loading={Boolean(busy)} disabled={!text.trim()} onPress={() => run(async () => { await post(`/partner/${shop.id}/reviews/${r.id}/reply`, { text }); setOpen(0); setText(''); await list.reload(); })} /></View>
              ) : <Btn title="Reply" small kind="ghost" onPress={() => { setOpen(r.id); setText(''); }} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />}
            </Card>
          )) : <Empty icon="star" title="No written reviews yet" text="Customers can rate you and write a few words after delivery." />) : d.complaints.length ? d.complaints.map((c: any) => (
            <Card key={c.id} onPress={() => router.push(`/partner/order/${c.orderId}`)} label={`Complaint on ${c.code}`}><Row between><T v="strong" style={{ flex: 1 }}>{c.topic}</T><Badge text={c.status === 'closed' ? 'Closed' : 'Open'} tone={c.status === 'closed' ? 'grey' : 'amber'} /></Row><T>{c.text}</T><T v="small">Order {c.code} · {c.when}</T></Card>
          )) : <Empty icon="shield" title="No complaints" text="Problems customers report about your orders show up here." />}
        </>
      )}</Load>
    </Screen>
  );
}
