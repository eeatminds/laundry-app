// The forms a driver fills in once: used one by one while signing up, and later from the account page.

import { useState } from 'react';
import { Btn, Card, Chip, Field, PhotoField, put, Row, T, Upload, useAction } from '@laundry/shared';
import { useDriver } from './driver-state';

export const PARTS = [
  { id: 'you', title: 'You and your city', icon: 'user' },
  { id: 'vehicle', title: 'Vehicle', icon: 'bike' },
  { id: 'docs', title: 'Documents', icon: 'file' },
  { id: 'bank', title: 'Bank account', icon: 'card' },
  { id: 'emergency', title: 'Emergency contact', icon: 'shield' },
] as const;
export type Part = (typeof PARTS)[number]['id'];
const VEHICLES = [['bike', 'Bike'], ['scooter', 'Scooter'], ['electric', 'Electric'], ['cycle', 'Cycle'], ['auto', 'Auto'], ['van', 'Van']];

export function partDone(d: any, part: Part): boolean {
  const motor = d.vehicle !== 'cycle';
  if (part === 'you') return Boolean(d.city && d.docs.photo);
  if (part === 'vehicle') return Boolean(d.vehicle && (!motor || (d.vehicleNo && d.docs.doc_rc)));
  if (part === 'docs') return Boolean(d.aadhaarLast4 && d.docs.doc_aadhaar && d.pan && d.docs.doc_pan && (!motor || (d.licenceNo && d.docs.doc_licence)));
  if (part === 'bank') return Boolean(d.bankAccount && d.bankIfsc && d.bankName);
  return Boolean(d.emergencyName && d.emergencyPhone);
}

export function DetailsForm({ part, onSaved, button = 'Save' }: { part: Part; onSaved: () => void; button?: string }) {
  const { home, reload } = useDriver();
  const d = home.driver;
  const { busy, run } = useAction();
  const [f, setF] = useState<any>({
    city: d.city, vehicle: d.vehicle || 'bike', vehicleNo: d.vehicleNo, licenceNo: d.licenceNo, pan: d.pan, aadhaarLast4: d.aadhaarLast4,
    bankName: d.bankName, bankAccount: d.bankAccount, bankIfsc: d.bankIfsc, emergencyName: d.emergencyName, emergencyPhone: d.emergencyPhone,
  });
  const [docs, setDocs] = useState<Record<string, Upload>>(d.docs);
  const set = (k: string) => (v: string) => setF({ ...f, [k]: v });
  const doc = (k: string) => ({ value: docs[k], onChange: (v: Upload) => setDocs({ ...docs, [k]: v }) });
  const motor = f.vehicle !== 'cycle';
  const fields: Record<Part, string[]> = {
    you: ['city'], vehicle: motor ? ['vehicle', 'vehicleNo'] : ['vehicle'], docs: motor ? ['aadhaarLast4', 'pan', 'licenceNo'] : ['aadhaarLast4', 'pan'],
    bank: ['bankName', 'bankAccount', 'bankIfsc'], emergency: ['emergencyName', 'emergencyPhone'],
  };
  const photos: Record<Part, string[]> = { you: ['photo'], vehicle: motor ? ['doc_rc'] : [], docs: motor ? ['doc_aadhaar', 'doc_pan', 'doc_licence'] : ['doc_aadhaar', 'doc_pan'], bank: [], emergency: [] };
  const full = fields[part].every((k) => String(f[k] || '').trim()) && photos[part].every((k) => docs[k]);
  const save = () => run(async () => {
    await put('/driver', { ...Object.fromEntries(fields[part].map((k) => [k, f[k]])), ...Object.fromEntries(photos[part].map((k) => [k, docs[k]!.id])) });
    await reload();
    onSaved();
  });
  return (
    <Card>
      {part === 'you' ? (
        <>
          <PhotoField label="Your photo" hint="Face clearly visible, no cap or sunglasses" kind="profile" {...doc('photo')} />
          <Field label="City you will work in" value={f.city} onChangeText={set('city')} maxLength={60} placeholder="Bengaluru" />
        </>
      ) : null}
      {part === 'vehicle' ? (
        <>
          <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 16 }}>{VEHICLES.map(([id, label]) => <Chip key={id} title={label} on={f.vehicle === id} onPress={() => set('vehicle')(id)} />)}</Row>
          {motor ? <><Field label="Vehicle number" value={f.vehicleNo} onChangeText={set('vehicleNo')} autoCapitalize="characters" maxLength={15} placeholder="KA03AB1234" /><PhotoField label="Registration (RC)" kind="driver_doc" {...doc('doc_rc')} /></> : <T v="small" style={{ marginBottom: 14 }}>No papers needed for a cycle.</T>}
        </>
      ) : null}
      {part === 'docs' ? (
        <>
          <Field label="Aadhaar, last 4 digits" value={f.aadhaarLast4} onChangeText={set('aadhaarLast4')} keyboardType="number-pad" maxLength={4} hint="Only the last 4. Cover the other 8 digits before you take the photo." />
          <PhotoField label="Aadhaar card" kind="driver_doc" {...doc('doc_aadhaar')} />
          <Field label="PAN" value={f.pan} onChangeText={set('pan')} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" />
          <PhotoField label="PAN card" kind="driver_doc" {...doc('doc_pan')} />
          {motor ? <><Field label="Driving licence number" value={f.licenceNo} onChangeText={set('licenceNo')} autoCapitalize="characters" maxLength={20} /><PhotoField label="Driving licence" kind="driver_doc" {...doc('doc_licence')} /></> : null}
        </>
      ) : null}
      {part === 'bank' ? (
        <>
          <Field label="Account holder name" value={f.bankName} onChangeText={set('bankName')} maxLength={80} />
          <Field label="Account number" value={f.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" maxLength={18} />
          <Field label="IFSC code" value={f.bankIfsc} onChangeText={set('bankIfsc')} autoCapitalize="characters" maxLength={11} placeholder="HDFC0001234" />
        </>
      ) : null}
      {part === 'emergency' ? (
        <>
          <Field label="Name" value={f.emergencyName} onChangeText={set('emergencyName')} maxLength={60} placeholder="Someone in your family" />
          <Field label="Phone" value={f.emergencyPhone} onChangeText={set('emergencyPhone')} keyboardType="phone-pad" maxLength={14} />
        </>
      ) : null}
      <Btn title={button} onPress={save} loading={Boolean(busy)} disabled={!full} />
    </Card>
  );
}
