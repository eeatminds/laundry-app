// Screens that are the same in both apps: notifications, chat, help.

import { router } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { absolute, post } from './api';
import { Icon } from './icons';
import { call } from './links';
import { PhotoField, Upload } from './photo';
import { useAction, useApi, useSession } from './session';
import { C, F } from './theme';
import { Badge, Btn, Card, Chip, Empty, Field, Load, Row, Screen, T } from './ui';

export function NotificationsScreen() {
  const list = useApi<any[]>('/notifications');
  const { refreshMe } = useSession();
  useEffect(() => {
    // Seen now: clear the counter, but keep the "new" marks until the next visit.
    const t = setTimeout(() => post('/notifications/read').then(refreshMe).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [refreshMe]);
  return (
    <Screen title="Notifications" back onRefresh={list.reload}>
      <Load of={list}>{(rows) => rows.length ? rows.map((n: any) => (
        <Card key={n.id} onPress={n.link ? () => router.push(n.link) : undefined}>
          <Row between gap={10}><T v="strong" style={{ flex: 1 }}>{n.title}</T>{!n.read ? <View accessibilityLabel="New" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.neel }} /> : null}</Row>
          <T v="small" color={C.ink}>{n.body}</T>
          <T v="small" style={{ marginTop: 4 }}>{n.when}</T>
        </Card>
      )) : <Empty icon="bell" title="Nothing yet" text="Updates about your orders will show up here." />}</Load>
    </Screen>
  );
}

const QUICK: Record<string, string[]> = {
  customer: ['I am at home', 'Please call when you reach', 'Leave it at the gate'],
  driver: ['I am on the way', 'I have reached', 'I will be 5 minutes late'],
  shop: ['We have started your order', 'Please check your final bill', 'It will be ready soon'],
};
export function ChatScreen({ orderId, channel }: { orderId: string; channel: string }) {
  const inset = useSafeAreaInsets();
  const chat = useApi(`/orders/${orderId}/chat/${channel}`, { poll: 8000 });
  const { busy, run } = useAction();
  const [text, setText] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const send = (t: string) => run(async () => {
    if (!t.trim()) return;
    await post(`/orders/${orderId}/chat/${channel}`, { text: t });
    setText('');
    await chat.reload();
  });
  return (
    <Screen title={chat.data ? `${chat.data.with} · ${chat.data.code}` : 'Chat'} back scroll={false} pad={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Load of={chat}>{(c) => (
          <>
            <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
              {c.messages.length ? c.messages.map((m: any) => {
                const mine = m.sender === c.me;
                return (
                  <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: mine ? C.neel : C.paper, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 }}>
                    <T color={mine ? '#fff' : C.ink}>{m.text}</T>
                    <T v="small" color={mine ? '#CDD5FF' : C.mute} style={{ fontSize: 12.5 }}>{m.when}</T>
                  </View>
                );
              }) : <Empty icon="chat" title="Say hello" text="Messages here are only about this order." />}
            </ScrollView>
            {c.open ? (
              <View style={{ backgroundColor: C.paper, borderTopWidth: 1, borderTopColor: C.line, padding: 12, gap: 10 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>{QUICK[c.me].map((q) => <Chip key={q} title={q} onPress={() => send(q)} />)}</ScrollView>
                <Row>
                  <TextInput accessibilityLabel="Message" value={text} onChangeText={setText} onSubmitEditing={() => send(text)} maxLength={500} placeholder="Write a message" placeholderTextColor="#8A92AE" style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 14, backgroundColor: C.mist, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink }} />
                  <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={Boolean(busy)} onPress={() => send(text)} style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.neel, alignItems: 'center', justifyContent: 'center' }}><Icon name="nav" color="#fff" size={20} /></Pressable>
                </Row>
              </View>
            ) : <View style={{ padding: 16, backgroundColor: C.paper }}><T v="small" center>This chat is closed.</T></View>}
            <View style={{ height: inset.bottom, backgroundColor: C.paper }} />
          </>
        )}</Load>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const TOPICS = {
  customer: ['Item missing or damaged', 'Not cleaned well', 'Wrong bill', 'Late pickup or delivery', 'Problem with a driver', 'Payment or refund', 'Something else'],
  driver: ['Customer not reachable', 'Problem at the shop', 'Accident or breakdown', 'Payment or cash', 'My documents', 'Something else'],
};
export function HelpScreen({ orderId, orderCode }: { orderId?: string; orderCode?: string }) {
  const { app, config } = useSession();
  const list = useApi<any[]>('/tickets');
  const { busy, run } = useAction();
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<Upload>(null);
  const send = () => run(async () => {
    const { id } = await post('/tickets', { topic, text, orderId: orderId ? Number(orderId) : undefined, photo: photo?.id });
    setTopic(''); setText(''); setPhoto(null);
    router.push(`/help/${id}` as any);
  });
  return (
    <Screen title="Help" back onRefresh={list.reload}>
      <Card>
        <T v="head" style={{ marginBottom: 12 }}>{orderCode ? `What went wrong with ${orderCode}?` : 'What do you need help with?'}</T>
        <Row style={{ flexWrap: 'wrap', marginBottom: topic ? 16 : 0 }} gap={8}>{TOPICS[app].map((t) => <Chip key={t} title={t} on={t === topic} onPress={() => setTopic(t)} />)}</Row>
        {topic ? (
          <>
            <Field label="Tell us what happened" multiline maxLength={1000} value={text} onChangeText={setText} />
            <PhotoField label="Photo (optional)" kind="ticket" value={photo} onChange={setPhoto} />
            <Btn title="Send to support" onPress={send} loading={Boolean(busy)} disabled={text.trim().length < 3} />
          </>
        ) : null}
      </Card>
      {config?.supportPhone ? <Btn title="Call support" icon="phone" kind="soft" onPress={() => call(config.supportPhone)} style={{ marginBottom: 14 }} /> : null}
      {list.data?.length ? <T v="head" style={{ marginVertical: 8 }}>Your requests</T> : null}
      {list.data?.map((t) => (
        <Card key={t.id} onPress={() => router.push(`/help/${t.id}` as any)}>
          <Row between><T v="strong" style={{ flex: 1 }}>{t.topic}</T><Badge text={{ open: 'Sent', answered: 'Answered', closed: 'Closed' }[t.status as string] || t.status} tone={t.status === 'answered' ? 'green' : t.status === 'open' ? 'amber' : 'grey'} /></Row>
          <T v="small">{t.when}</T>
        </Card>
      ))}
    </Screen>
  );
}
export function TicketScreen({ id }: { id: string }) {
  const t = useApi(`/tickets/${id}`);
  const { busy, run } = useAction();
  const [text, setText] = useState('');
  const send = () => run(async () => {
    await post(`/tickets/${id}/messages`, { text });
    setText('');
    await t.reload();
  });
  return (
    <Screen title={t.data?.topic || 'Request'} back="/help" footer={t.data ? <Row style={{ alignItems: 'flex-end' }}><View style={{ flex: 1, marginBottom: -16 }}><Field label="Reply" value={text} onChangeText={setText} maxLength={1000} /></View><Btn title="Send" onPress={send} loading={Boolean(busy)} disabled={!text.trim()} /></Row> : undefined}>
      <Load of={t}>{(d) => d.messages.map((m: any) => (
        <Card key={m.id} style={m.sender === 'office' ? { backgroundColor: C.neelSoft } : undefined}>
          <T v="strong">{m.sender === 'office' ? 'Support' : 'You'}</T>
          <T>{m.text}</T>
          {m.photo ? <Image source={{ uri: absolute(m.photo) }} style={{ width: '100%', height: 190, borderRadius: 12, marginTop: 10 }} /> : null}
          <T v="small" style={{ marginTop: 4 }}>{m.when}</T>
        </Card>
      ))}</Load>
    </Screen>
  );
}
