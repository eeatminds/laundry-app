import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Btn, Card, Chip, Chips, Field, goBack, MapBox, Notice, patch, PhotoField, Radio, Row, Screen, T, Toggle, toPaise, useAction, useSession, whereAmI } from '@laundry/shared';
import { NoShop } from '../../partner-setup';
import { useApp } from '../../state';

const TITLES: Record<string, string> = { profile: 'Name, photo and about', place: 'Address and phone', hours: 'Hours and speed', docs: 'Documents and GST', bank: 'Bank account' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = Array.from({ length: 37 }, (_, i) => { const m = 300 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const pretty = (t: string) => { const h = Number(t.slice(0, 2)); return `${h % 12 || 12}${t.slice(3) === '00' ? '' : `:${t.slice(3)}`} ${h < 12 ? 'am' : 'pm'}`; };

export default function Edit() {
  const { shop } = useApp();
  return shop ? <Form key={shop.id} /> : <NoShop />;
}
function Form() {
  const part = useLocalSearchParams<{ part: string }>().part || 'profile';
  const { shop, reloadShops, place } = useApp();
  const { config } = useSession();
  const { busy, run } = useAction();
  const start = shop.lat != null ? shop : place || config?.demoPoint || { lat: 20.6, lng: 78.9 };
  const [f, setF] = useState<any>({
    kind: shop.kind, name: shop.name, about: shop.about, phone: shop.phone, address: shop.address, lat: start.lat, lng: start.lng, openTime: shop.openTime, closeTime: shop.closeTime,
    daysOff: shop.daysOff, gstin: shop.gstin, bankName: shop.bankName, bankAccount: shop.bankAccount, bankIfsc: shop.bankIfsc, minOrder: String(shop.minOrder / 100),
    turnaroundHours: shop.turnaroundHours, express: shop.express, expressHours: String(shop.expressHours), expressPct: String(shop.expressPct),
  });
  const [photo, setPhoto] = useState(shop.photo ? { id: shop.photoId, url: shop.photo } : null);
  const [idDoc, setIdDoc] = useState(shop.docIdUrl ? { id: shop.docId, url: shop.docIdUrl } : null);
  const [licence, setLicence] = useState(shop.docLicenceUrl ? { id: shop.docLicence, url: shop.docLicenceUrl } : null);
  const set = (k: string) => (v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const bodies: Record<string, () => any> = {
    profile: () => ({ kind: f.kind, name: f.name, about: f.about, ...(photo ? { photoId: photo.id } : {}) }),
    place: () => ({ address: f.address, phone: f.phone, lat: f.lat, lng: f.lng }),
    hours: () => ({ openTime: f.openTime, closeTime: f.closeTime, daysOff: f.daysOff, minOrder: toPaise(f.minOrder || '0') ?? -1, turnaroundHours: f.turnaroundHours, express: f.express, ...(f.express ? { expressHours: Number(f.expressHours), expressPct: Number(f.expressPct) } : {}) }),
    docs: () => ({ gstin: f.gstin, ...(idDoc ? { docId: idDoc.id } : {}), ...(licence ? { docLicence: licence.id } : {}) }),
    bank: () => ({ bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.bankIfsc }),
  };
  const save = () => run(async () => {
    await patch(`/partner/${shop.id}`, bodies[part]());
    await reloadShops();
    goBack('/partner/shop');
  });
  return (
    <Screen title={TITLES[part]} back="/partner/shop" footer={<Btn title="Save" onPress={save} loading={Boolean(busy)} />}>
      {shop.status === 'approved' && part !== 'hours' ? <Notice text={part === 'profile' ? 'If you change the name or type, our office checks the shop again before customers see it.' : 'If you change this, our office checks the shop again before customers see it.'} /> : null}
      {part === 'profile' ? (
        <Card>
          <PhotoField label="Shop photo" hint="Your front or washing area" kind="shop" value={photo} onChange={setPhoto} />
          <Field label="Name customers see" value={f.name} onChangeText={set('name')} maxLength={60} />
          <Field label="About (optional)" value={f.about} onChangeText={set('about')} maxLength={300} multiline placeholder="What you are good at" />
          <Radio on={f.kind === 'laundry'} title="Laundry or dry cleaner" onPress={() => set('kind')('laundry')} />
          <Radio on={f.kind === 'hotel'} title="Hotel with a laundry" onPress={() => set('kind')('hotel')} />
        </Card>
      ) : null}
      {part === 'place' ? (
        <>
          <MapBox height={250} pick={{ lat: f.lat, lng: f.lng }} onPick={(p) => setF((x: any) => ({ ...x, ...p }))} />
          <Row between style={{ marginVertical: 12 }}><T v="small" style={{ flex: 1 }}>Move the map so the pin is on your door.</T><Btn title="Find me" icon="nav" small kind="soft" onPress={() => run(async () => { const p = await whereAmI(); setF((x: any) => ({ ...x, ...p })); })} /></Row>
          <Card><Field label="Full address" value={f.address} onChangeText={set('address')} maxLength={200} multiline /><Field label="Phone for drivers and customers" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={14} /></Card>
        </>
      ) : null}
      {part === 'hours' ? (
        <>
          <Card>
            <T v="strong" style={{ marginBottom: 8 }}>Opens at {pretty(f.openTime)}</T><Chips>{TIMES.filter((t) => t < '14:00').map((t) => <Chip key={t} title={pretty(t)} on={f.openTime === t} onPress={() => set('openTime')(t)} />)}</Chips>
            <T v="strong" style={{ marginVertical: 8 }}>Closes at {pretty(f.closeTime)}</T><Chips>{TIMES.filter((t) => t > '12:00').map((t) => <Chip key={t} title={pretty(t)} on={f.closeTime === t} onPress={() => set('closeTime')(t)} />)}</Chips>
            <T v="strong" style={{ marginVertical: 8 }}>Weekly holiday</T><Row gap={8} style={{ flexWrap: 'wrap' }}>{DAYS.map((d, i) => <Chip key={d} title={d} on={f.daysOff.includes(i)} onPress={() => set('daysOff')(f.daysOff.includes(i) ? f.daysOff.filter((x: number) => x !== i) : [...f.daysOff, i])} />)}</Row>
          </Card>
          <Card>
            <T v="strong" style={{ marginBottom: 8 }}>Clothes are ready in</T><Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 12 }}>{[12, 24, 36, 48, 72, 96].map((h) => <Chip key={h} title={h >= 48 && h % 24 === 0 ? `${h / 24} days` : `${h} hours`} on={f.turnaroundHours === h} onPress={() => set('turnaroundHours')(h)} />)}</Row>
            <Toggle label="Offer express service" hint="Faster, for an extra charge you set" on={f.express} onChange={set('express')} />
            {f.express ? <Row style={{ marginTop: 10 }}><FieldBox label="Ready in hours" value={f.expressHours} onChange={set('expressHours')} /><FieldBox label="Extra charge in %" value={f.expressPct} onChange={set('expressPct')} /></Row> : null}
          </Card>
          <Card><Field label="Minimum order in rupees" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="numeric" maxLength={6} hint="0 means no minimum." /></Card>
        </>
      ) : null}
      {part === 'docs' ? (
        <Card>
          <PhotoField label="Owner ID proof" hint="PAN card or driving licence" kind="shop_doc" value={idDoc} onChange={setIdDoc} />
          <PhotoField label="Shop licence (optional)" hint="Trade licence or hotel registration" kind="shop_doc" value={licence} onChange={setLicence} />
          <Field label="GST number (optional)" value={f.gstin} onChangeText={set('gstin')} autoCapitalize="characters" maxLength={15} hint="GST is added to your bills only when this is filled in." />
        </Card>
      ) : null}
      {part === 'bank' ? (
        <Card>
          <Field label="Account holder name" value={f.bankName} onChangeText={set('bankName')} maxLength={80} />
          <Field label="Account number" value={f.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" maxLength={18} />
          <Field label="IFSC code" value={f.bankIfsc} onChangeText={set('bankIfsc')} autoCapitalize="characters" maxLength={11} placeholder="HDFC0001234" />
        </Card>
      ) : null}
    </Screen>
  );
}
const FieldBox = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <Card style={{ flex: 1, padding: 0, marginBottom: 0 }}><Field label={label} value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={3} /></Card>;
