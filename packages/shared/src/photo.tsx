// Take or choose a photo and upload it.

import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { absolute, post } from './api';
import { Icon } from './icons';
import { useAction } from './session';
import { C } from './theme';
import { Btn, Sheet, T } from './ui';

export type Upload = { id: string; url: string } | null;

export function PhotoField({ label, hint, kind, value, onChange }: { label: string; hint?: string; kind: string; value: Upload; onChange: (f: Upload) => void }) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useAction();
  const pick = (camera: boolean) => run(async () => {
    setOpen(false);
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Allow the camera in your phone settings to take a photo.');
    const opt: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };
    const r = camera ? await ImagePicker.launchCameraAsync(opt) : await ImagePicker.launchImageLibraryAsync(opt);
    if (r.canceled) return;
    const data = r.assets[0].base64;
    if (!data) throw new Error('This photo could not be read. Try another one.');
    onChange(await post('/files', { kind, data }));
  });
  return (
    <View style={{ marginBottom: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? 'change photo' : 'add photo'}`} disabled={Boolean(busy)} onPress={() => (Platform.OS === 'web' ? pick(false) : setOpen(true))} style={[s.box, value && { borderStyle: 'solid', borderColor: C.leaf }]}>
        {value ? <Image source={{ uri: absolute(value.url) }} style={s.img} /> : <View style={[s.img, { alignItems: 'center', justifyContent: 'center' }]}><Icon name="camera" color={C.neel} /></View>}
        <View style={{ flex: 1 }}>
          <T v="strong">{label}</T>
          <T v="small">{busy ? 'Uploading…' : value ? 'Added. Tap to change.' : hint || 'Tap to add a photo'}</T>
        </View>
        {value ? <Icon name="check" color={C.leaf} weight={2.4} /> : null}
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Btn title="Take a photo" icon="camera" onPress={() => pick(true)} />
        <Btn title="Choose from gallery" kind="soft" onPress={() => pick(false)} style={{ marginTop: 10 }} />
      </Sheet>
    </View>
  );
}
const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, paddingRight: 16, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B4BDD8', backgroundColor: C.paper },
  img: { width: 58, height: 58, borderRadius: 9, backgroundColor: C.neelSoft },
});
