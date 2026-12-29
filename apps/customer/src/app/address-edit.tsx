import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, Field, goBack, MapBox, patch, post, Row, Screen, T, useAction, useSession, whereAmI } from '@laundry/shared';
import { useApp } from '../state';

const INDIA = { lat: 20.6, lng: 78.9 };
export default function AddressEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { addresses, setAddresses, choose, place } = useApp();
  const { config } = useSession();
  const old = addresses?.find((a) => String(a.id) === id);
  const start = old || place || config?.demoPoint || INDIA;
  const { busy, run } = useAction();
  const [pin, setPin] = useState<{ lat: number; lng: number }>({ lat: start.lat, lng: start.lng });
  const [moved, setMoved] = useState(Boolean(old || place || config?.demoPoint));
  const [f, setF] = useState({ label: old?.label || 'Home', house: old?.house || '', area: old?.area || '', landmark: old?.landmark || '' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  const save = () => run(async () => {
    const body = { ...f, ...pin };
    const list = await (old ? patch(`/addresses/${old.id}`, body) : post('/addresses', body));
    setAddresses(list);
    const a = old ? list.find((x: any) => x.id === old.id) : list[0];
    choose({ lat: a.lat, lng: a.lng, label: a.label, line: `${a.house}, ${a.area}`, addressId: a.id });
    goBack('/addresses');
  });
  return (
    <Screen title={old ? 'Edit address' : 'New address'} back="/addresses" footer={<Btn title="Save address" onPress={save} loading={busy === 'busy'} disabled={!moved || !f.house.trim() || f.area.trim().length < 2} />}>
      <MapBox height={260} pick={pin} onPick={(p) => { setPin(p); setMoved(true); }} />
      <Row between style={{ marginVertical: 12 }}>
        <T v="small" style={{ flex: 1 }}>Move the map so the pin is on your door.</T>
        <Btn title="Find me" icon="nav" small kind="soft" loading={busy === 'gps'} onPress={() => run(async () => { setPin(await whereAmI()); setMoved(true); }, 'gps')} />
      </Row>
      <Card>
        <Row gap={8} style={{ marginBottom: 16 }}>{['Home', 'Work', 'Other'].map((l) => <Chip key={l} title={l} on={f.label === l} onPress={() => set('label')(l)} />)}</Row>
        <Field label="Flat, floor, building" value={f.house} onChangeText={set('house')} maxLength={120} placeholder="Flat 302, Lake View Apartments" />
        <Field label="Street and area" value={f.area} onChangeText={set('area')} maxLength={160} placeholder="12th Main, Indiranagar" />
        <Field label="Landmark (optional)" value={f.landmark} onChangeText={set('landmark')} maxLength={120} placeholder="Opposite the park gate" />
      </Card>
      <View />
    </Screen>
  );
}
