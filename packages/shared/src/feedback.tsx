// Short messages at the bottom, and yes/no questions. Both work the same on web and phones.

import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, MAX_WIDTH } from './theme';

type Tone = 'good' | 'bad';
type Question = { title: string; body?: string; yes?: string; no?: string; danger?: boolean };
const Ctx = createContext<{ toast: (text: string, tone?: Tone) => void; hush: () => void; ask: (q: Question) => Promise<boolean> }>(null as any);
export const useToast = () => useContext(Ctx).toast;
/** Takes the last message away, for example an old error when the person tries again. */
export const useHush = () => useContext(Ctx).hush;
export const useAsk = () => useContext(Ctx).ask;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [note, setNote] = useState<{ text: string; tone: Tone } | null>(null);
  const [q, setQ] = useState<Question | null>(null);
  const answer = useRef<(v: boolean) => void>(() => {});
  const timer = useRef<any>(null);
  const toast = useCallback((text: string, tone: Tone = 'good') => {
    clearTimeout(timer.current);
    setNote({ text, tone });
    timer.current = setTimeout(() => setNote(null), tone === 'bad' ? 5000 : 2800);
  }, []);
  const hush = useCallback(() => { clearTimeout(timer.current); setNote(null); }, []);
  const ask = useCallback((question: Question) => new Promise<boolean>((resolve) => { answer.current = resolve; setQ(question); }), []);
  const done = (v: boolean) => { setQ(null); answer.current(v); };
  const value = useMemo(() => ({ toast, hush, ask }), [toast, hush, ask]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {note && (
        <View style={s.toastWrap} pointerEvents="box-none">
          <Pressable onPress={() => setNote(null)} style={[s.toast, note.tone === 'bad' && { backgroundColor: C.rose }]} accessibilityRole="alert">
            <Text style={s.toastText}>{note.text}</Text>
          </Pressable>
        </View>
      )}
      <Modal visible={Boolean(q)} transparent animationType="fade" onRequestClose={() => done(false)}>
        <Pressable style={s.shade} onPress={() => done(false)} accessibilityLabel="Close">
          <Pressable style={s.box} onPress={() => {}}>
            <Text style={s.title}>{q?.title}</Text>
            {q?.body ? <Text style={s.body}>{q.body}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <Pressable accessibilityRole="button" onPress={() => done(false)} style={[s.btn, { backgroundColor: C.mist }]}><Text style={[s.btnText, { color: C.ink }]}>{q?.no || 'Go back'}</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => done(true)} style={[s.btn, { backgroundColor: q?.danger ? C.rose : C.neel }]}><Text style={s.btnText}>{q?.yes || 'Yes'}</Text></Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Ctx.Provider>
  );
}
const s = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 96, alignItems: 'center', paddingHorizontal: 16 },
  toast: { backgroundColor: C.ink, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 13, maxWidth: MAX_WIDTH - 32 },
  toastText: { color: '#fff', fontFamily: F.semi, fontSize: 15, lineHeight: 21 },
  shade: { flex: 1, backgroundColor: 'rgba(19,26,58,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  box: { backgroundColor: C.paper, borderRadius: 20, padding: 22, width: '100%', maxWidth: 380 },
  title: { fontFamily: F.head, fontSize: 21, color: C.ink },
  body: { fontFamily: F.body, fontSize: 15.5, lineHeight: 22, color: C.mute, marginTop: 8 },
  btn: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  btnText: { color: '#fff', fontFamily: F.bold, fontSize: 16, textAlign: 'center' },
});
