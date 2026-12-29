// Building blocks used by every screen in both apps.

import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ComponentRef, ReactNode, Ref, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art } from './art';
import { Icon } from './icons';
import { money, ORDER_STATUS } from './format';
import { C, F, MAX_WIDTH } from './theme';

const V = StyleSheet.create({
  display: { fontFamily: F.display, fontSize: 32, lineHeight: 36, color: C.ink, letterSpacing: -0.6 },
  title: { fontFamily: F.head, fontSize: 23, lineHeight: 28, color: C.ink, letterSpacing: -0.3 },
  head: { fontFamily: F.head, fontSize: 18, lineHeight: 23, color: C.ink },
  strong: { fontFamily: F.semi, fontSize: 16, lineHeight: 22, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.ink },
  small: { fontFamily: F.body, fontSize: 14, lineHeight: 20, color: C.mute },
});
export type Variant = keyof typeof V;
export function T({ v = 'body', color, center, style, lines, children }: { v?: Variant; color?: string; center?: boolean; style?: StyleProp<TextStyle>; lines?: number; children: ReactNode }) {
  return <Text numberOfLines={lines} accessibilityRole={v === 'display' || v === 'title' ? 'header' : undefined} style={[V[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}>{children}</Text>;
}

export const Row = ({ children, style, gap = 10, between }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; between?: boolean }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, between && { justifyContent: 'space-between' }, style]}>{children}</View>
);
export const Card = ({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) =>
  onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [S.card, style, pressed && { opacity: 0.8 }]}>{children}</Pressable>
  ) : <View style={[S.card, style]}>{children}</View>;
export const Line = () => <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />;

type Kind = 'primary' | 'soft' | 'ghost' | 'danger' | 'gold' | 'night';
const KINDS: Record<Kind, [string, string]> = {
  primary: [C.neel, '#fff'], soft: [C.neelSoft, C.neelDark], ghost: ['transparent', C.neel], danger: [C.roseSoft, C.rose], gold: [C.marigold, C.ink], night: ['#2A3363', '#fff'],
};
export function Btn({ title, onPress, kind = 'primary', loading, disabled, icon, small, style }: {
  title: string; onPress: () => void; kind?: Kind; loading?: boolean; disabled?: boolean; icon?: string; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const [bg, fg] = KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled || loading) }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [S.btn, small && S.btnSmall, { backgroundColor: bg }, (disabled || pressed) && { opacity: disabled ? 0.45 : 0.85 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} size={small ? 17 : 20} color={fg} weight={2} /> : null}
          <Text style={{ fontFamily: F.bold, fontSize: small ? 14.5 : 16.5, color: fg, textAlign: 'center', flexShrink: 1 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Round white button that sits on a picture. */
export const RoundBtn = ({ icon, label, onPress, color = C.ink, fill }: { icon: string; label: string; onPress: () => void; color?: string; fill?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
    <Icon name={icon} size={21} color={color} fill={fill} weight={2.1} />
  </Pressable>
);

export function Field({ label, error, hint, style, right, ...input }: TextInputProps & { label: string; error?: string; hint?: string; right?: ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={S.label}>{label}</Text>
      <View style={[S.inputBox, on && { borderColor: C.neel }, error ? { borderColor: C.rose } : null]}>
        <TextInput
          accessibilityLabel={label} placeholderTextColor="#8A92AE" {...input}
          onFocus={(e) => { setOn(true); input.onFocus?.(e); }} onBlur={(e) => { setOn(false); input.onBlur?.(e); }}
          style={[S.input, input.multiline && { minHeight: 84, paddingTop: 13, textAlignVertical: 'top' }, style]}
        />
        {right}
      </View>
      {error || hint ? <Text style={[S.hint, error ? { color: C.rose } : null]}>{error || hint}</Text> : null}
    </View>
  );
}

export function Chip({ title, on, onPress, icon }: { title: string; on?: boolean; onPress: () => void; icon?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: Boolean(on) }} onPress={onPress} style={[S.chip, on && { backgroundColor: C.neel, borderColor: C.neel }]}>
      {icon ? <Icon name={icon} size={17} color={on ? '#fff' : C.ink} /> : null}
      <Text style={{ fontFamily: F.semi, fontSize: 14.5, color: on ? '#fff' : C.ink }}>{title}</Text>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>{children}</ScrollView>
);

const TONES = { blue: [C.neelSoft, C.neelDark], amber: [C.marigoldSoft, C.marigoldInk], green: [C.leafSoft, '#0A5A3F'], red: [C.roseSoft, '#8F1C33'], grey: [C.mist, C.mute] } as const;
export type Tone = keyof typeof TONES;
export const Badge = ({ text, tone = 'grey' }: { text: string; tone?: Tone }) => (
  <View style={{ backgroundColor: TONES[tone][0], borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4, alignSelf: 'flex-start' }}>
    <Text style={{ fontFamily: F.semi, fontSize: 13, color: TONES[tone][1] }}>{text}</Text>
  </View>
);
export const StatusBadge = ({ status }: { status: string }) => <Badge text={ORDER_STATUS[status]?.label || status} tone={ORDER_STATUS[status]?.tone} />;
export const Notice = ({ text, tone = 'blue', icon, children }: { text: string; tone?: Tone; icon?: string; children?: ReactNode }) => (
  <View style={{ backgroundColor: TONES[tone][0], borderRadius: 14, padding: 14, marginBottom: 14 }}>
    <Row style={{ alignItems: 'flex-start' }}>
      {icon ? <Icon name={icon} size={20} color={TONES[tone][1]} /> : null}
      <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 15, lineHeight: 21, color: TONES[tone][1] }}>{text}</Text>
    </Row>
    {children}
  </View>
);

/** The order number, shown as the punched tag a laundry pins to your clothes. */
export const LaundryTag = ({ code, big }: { code: string; big?: boolean }) => (
  <View style={[S.tag, big && { paddingVertical: 7, paddingRight: 14 }]} accessibilityLabel={`Order ${code}`}>
    <View style={S.tagHole} />
    <Text style={{ fontFamily: F.bold, fontSize: big ? 17 : 13.5, letterSpacing: 1.4, color: C.marigoldInk }}>{code}</Text>
  </View>
);

export function Stepper({ value, onChange, step = 1, min = 0, unit = '' }: { value: number; onChange: (v: number) => void; step?: number; min?: number; unit?: string }) {
  const set = (v: number) => onChange(Math.max(min, Math.round(v * 100) / 100));
  return (
    <View style={S.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel="Less" hitSlop={6} onPress={() => set(value - step)} style={S.stepBtn}><Icon name="minus" size={17} color="#fff" weight={2.6} /></Pressable>
      <Text style={S.stepText}>{value}{unit ? ` ${unit}` : ''}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="More" hitSlop={6} onPress={() => set(value + step)} style={S.stepBtn}><Icon name="plus" size={17} color="#fff" weight={2.6} /></Pressable>
    </View>
  );
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <View style={{ flex: 1 }}><T v="strong">{label}</T>{hint ? <T v="small">{hint}</T> : null}</View>
      <Knob on={on} />
    </Pressable>
  );
}
const Knob = ({ on }: { on: boolean }) => (
  <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? C.leaf : '#C4CADD', alignItems: on ? 'flex-end' : 'flex-start' }}>
    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' }} />
  </View>
);
/** The switch alone, for a row that has its own words. */
export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
  <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={10} onPress={() => onChange(!on)}><Knob on={on} /></Pressable>
);

export function Segments({ items, value, onChange }: { items: { id: string; label: string; count?: number }[]; value: string; onChange: (id: string) => void }) {
  return (
    <Chips>
      {items.map((i) => <Chip key={i.id} title={i.count ? `${i.label} (${i.count})` : i.label} on={i.id === value} onPress={() => onChange(i.id)} />)}
    </Chips>
  );
}

export function Radio({ on, title, note, onPress, right }: { on: boolean; title: string; note?: string; onPress: () => void; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={[S.radio, on && { borderColor: C.neel, backgroundColor: '#F6F8FF' }]}>
      <View style={[S.dot, on && { borderColor: C.neel }]}>{on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: C.neel }} /> : null}</View>
      <View style={{ flex: 1 }}><T v="strong">{title}</T>{note ? <T v="small">{note}</T> : null}</View>
      {right}
    </Pressable>
  );
}

export function ListRow({ icon, title, note, right, onPress, danger, last }: { icon?: string; title: string; note?: string; right?: ReactNode; onPress?: () => void; danger?: boolean; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={({ pressed }) => [S.listRow, !last && { borderBottomWidth: 1, borderBottomColor: C.line }, pressed && { opacity: 0.6 }]}>
      {icon ? <Icon name={icon} color={danger ? C.rose : C.neel} /> : null}
      <View style={{ flex: 1 }}><T v="strong" color={danger ? C.rose : undefined}>{title}</T>{note ? <T v="small">{note}</T> : null}</View>
      {right}
      {onPress && !danger ? <Icon name="next" size={17} color={C.mute} /> : null}
    </Pressable>
  );
}

export const Stars = ({ value, onChange, size = 18 }: { value: number; onChange?: (n: number) => void; size?: number }) => (
  <Row gap={onChange ? 8 : 2}>
    {[1, 2, 3, 4, 5].map((n) => {
      const star = <Icon name="star" size={size} color={C.marigold} fill={n <= value ? C.marigold : 'none'} />;
      return onChange ? <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} onPress={() => onChange(n)} hitSlop={4}>{star}</Pressable> : <View key={n}>{star}</View>;
    })}
  </Row>
);
/** Rating as a filled pill, green from 4 up. */
export const RatePill = ({ rating, count }: { rating: number | null; count?: number }) => (
  <Row gap={6}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: !rating ? C.mist : rating >= 4 ? C.leaf : rating >= 3 ? '#8A6100' : C.rose, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 }}>
      {rating ? <Icon name="star" size={12} color="#fff" fill="#fff" /> : null}
      <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: rating ? '#fff' : C.mute }}>{rating ? rating.toFixed(1) : 'New'}</Text>
    </View>
    {rating && count ? <Text style={{ fontFamily: F.medium, fontSize: 14, color: C.mute }}>{count} {count === 1 ? 'rating' : 'ratings'}</Text> : null}
  </Row>
);
export const Rating = ({ rating, count }: { rating: number | null; count?: number }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <Icon name="star" size={15} color={rating ? C.marigold : C.mute} fill={rating ? C.marigold : 'none'} />
    <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{rating ? rating.toFixed(1) : 'New'}{rating && count ? <Text style={{ color: C.mute, fontFamily: F.body }}> ({count})</Text> : null}</Text>
  </View>
);

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(19,26,58,0.5)' }]} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, maxHeight: '88%', backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
          <Row between style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 }}>
            <T v="title" style={{ flex: 1 }}>{title}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose}><Icon name="close" /></Pressable>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 20 + inset.bottom }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function goBack(fallback = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as any);
}

/**
 * Page frame: optional title bar, scrolling content, optional bar fixed to the bottom.
 * It makes room for the keyboard on Android too, where the window no longer shrinks by itself.
 */
export function Screen({ title, back, right, children, footer, onRefresh, scroll = true, pad = true, bg = C.mist, tabs, dark, over, scroller }: {
  title?: string; back?: boolean | string; right?: ReactNode; children: ReactNode; footer?: ReactNode; onRefresh?: () => Promise<any> | void; scroll?: boolean; pad?: boolean; bg?: string; tabs?: boolean;
  /** The top of the page is a dark colour, so the clock and battery are shown in white. */
  dark?: boolean;
  /** Something that floats above the bottom edge. */
  over?: ReactNode;
  scroller?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const inset = useSafeAreaInsets();
  const focused = useIsFocused();
  const [busy, setBusy] = useState(false);
  const body: ViewStyle = { padding: pad ? 16 : 0, paddingBottom: (over ? 150 : 24) + (footer || tabs ? 0 : inset.bottom) };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: bg }}>
      {focused ? <StatusBar style={dark ? 'light' : 'dark'} /> : null}
      {title !== undefined ? (
        <Row style={{ paddingTop: inset.top + 10, paddingBottom: 12, paddingHorizontal: 16, backgroundColor: C.paper, borderBottomWidth: 1, borderBottomColor: C.line, minHeight: inset.top + 58 }}>
          {back ? <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => goBack(typeof back === 'string' ? back : '/')}><Icon name="back" weight={2.2} /></Pressable> : null}
          <T v="title" style={{ flex: 1 }} lines={1}>{title}</T>
          {right ? <View style={{ alignSelf: 'center' }}>{right}</View> : null}
        </Row>
      ) : null}
      <View style={{ flex: 1 }}>
        {scroll ? (
          <ScrollView
            ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={body} showsVerticalScrollIndicator={false}
            refreshControl={onRefresh && Platform.OS !== 'web' ? <RefreshControl refreshing={busy} onRefresh={async () => { setBusy(true); await onRefresh(); setBusy(false); }} /> : undefined}
          >{children}</ScrollView>
        ) : <View style={[{ flex: 1 }, body]}>{children}</View>}
        {over ? <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 12 + (tabs || footer ? 0 : inset.bottom) }}>{over}</View> : null}
      </View>
      {footer ? <View style={{ padding: 16, paddingBottom: 16 + (tabs ? 0 : inset.bottom), backgroundColor: C.paper, borderTopWidth: 1, borderTopColor: C.line }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Tab bar tall enough for our label size, above the phone's own bottom bar. */
export function useTabBar() {
  const { bottom } = useSafeAreaInsets();
  return { backgroundColor: C.paper, borderTopColor: C.line, height: 70 + bottom, paddingTop: 5, paddingBottom: 6 + bottom };
}

export const Loading = () => <View style={{ padding: 48 }}><ActivityIndicator color={C.neel} size="large" accessibilityLabel="Loading" /></View>;
export function Empty({ icon, art, title, text, action, onAction }: { icon: string; art?: string; title: string; text?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 }}>
      {art ? <Art name={art} size={112} style={{ marginBottom: 6 }} /> : <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.neelSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name={icon} size={36} color={C.neel} /></View>}
      <T v="head" center>{title}</T>
      {text ? <T v="small" center style={{ maxWidth: 290 }}>{text}</T> : null}
      {action && onAction ? <Btn title={action} onPress={onAction} small style={{ marginTop: 10 }} /> : null}
    </View>
  );
}
/** Shows a loader, an error with a retry, or the content. */
export function Load({ of, wait, children }: { of: { data: any; error: string; loading: boolean; reload: () => any }; wait?: ReactNode; children: (data: any) => ReactNode }) {
  if (of.data) return <>{children(of.data)}</>;
  if (of.error) return <Empty icon="help" title="This did not load" text={of.error} action="Try again" onAction={of.reload} />;
  return <>{wait || <Loading />}</>;
}

export function BillView({ bill, estimate }: { bill: any; estimate?: boolean }) {
  const lines: [string, number][] = [
    ['Laundry charge', bill.subtotal], ['Express service', bill.expressFee], ['Discount', -bill.discount], ['Pickup and delivery', bill.deliveryFee],
    ['Platform fee', bill.platformFee], ['GST', bill.tax], ['Tip for the drivers', bill.tip], ['Rounding', bill.rounding],
  ];
  return (
    <View style={{ gap: 8 }}>
      {lines.map(([label, v]) => (v || label === 'Pickup and delivery' || label === 'Laundry charge' ? (
        <Row key={label} between>
          <T v="body" color={C.mute}>{label}</T>
          <T v="body" color={v < 0 && label === 'Discount' ? C.leaf : undefined}>{label === 'Pickup and delivery' && !v ? 'Free' : money(v)}</T>
        </Row>
      ) : null))}
      <View style={{ height: 1, backgroundColor: C.line, marginVertical: 4 }} />
      <Row between><T v="head">{estimate ? 'Estimated total' : 'Total'}</T><T v="head">{money(bill.total)}</T></Row>
    </View>
  );
}

export const Avatar = ({ uri, name, size = 48 }: { uri?: string; name: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.neelSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    {uri ? <Image source={{ uri }} style={{ width: size, height: size }} /> : <Text style={{ fontFamily: F.bold, fontSize: size * 0.4, color: C.neel }}>{(name || '?').slice(0, 1).toUpperCase()}</Text>}
  </View>
);

/** Seven bars, one per day. A tap on a day shows its numbers. The best day is chosen first. */
export function DayBars({ days, value, note }: { days: any[]; value: (d: any) => number; note?: (d: any) => string }) {
  const top = Math.max(1, ...days.map(value));
  const best = days.reduce((m, d, i) => (value(d) > value(days[m]) ? i : m), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const on = picked ?? best;
  const d = days[on];
  return (
    <View style={{ marginTop: 14 }}>
      <Row between style={{ backgroundColor: C.mist, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 }}><T v="small">{d.short}, {d.label}{note ? ` · ${note(d)}` : ''}</T><T v="strong">{money(value(d))}</T></Row>
      <Row gap={0} style={{ alignItems: 'flex-end', height: 116, borderBottomWidth: 1, borderBottomColor: C.line }}>
        {days.map((x, i) => (
          <Pressable key={x.label} accessibilityRole="button" accessibilityState={{ selected: i === on }} accessibilityLabel={`${x.short} ${x.label}: ${money(value(x))}`} onPress={() => setPicked(i)} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
            <View style={{ width: 22, height: value(x) ? Math.max(4, (value(x) / top) * 96) : 2, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: i === on ? C.neel : '#A9B6F2' }} />
          </Pressable>
        ))}
      </Row>
      <Row gap={0} style={{ marginTop: 6 }}>{days.map((x, i) => <Text key={x.label} style={{ flex: 1, textAlign: 'center', fontFamily: i === on ? F.bold : F.medium, fontSize: 12.5, color: i === on ? C.ink : C.mute }}>{x.short}</Text>)}</Row>
    </View>
  );
}
/** Move week by week through the past. */
export function WeekNav({ title, back, onChange }: { title: string; back: number; onChange: (n: number) => void }) {
  const arrow = (icon: string, label: string, to: number, ok: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!ok} hitSlop={8} onPress={() => onChange(to)} style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: C.neelSoft, alignItems: 'center', justifyContent: 'center', opacity: ok ? 1 : 0.35 }}><Icon name={icon} size={17} color={C.neelDark} weight={2.6} /></Pressable>
  );
  return <Row between>{arrow('back', 'Week before', back + 1, back < 52)}<T v="head">{title}</T>{arrow('next', 'Week after', back - 1, back > 0)}</Row>;
}

const S = StyleSheet.create({
  card: { backgroundColor: C.paper, borderRadius: 18, padding: 16, marginBottom: 12 },
  btn: { minHeight: 52, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 42, borderRadius: 11, paddingHorizontal: 14 },
  label: { fontFamily: F.semi, fontSize: 14.5, color: C.ink, marginBottom: 7 },
  inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#C9D0E4', borderRadius: 13, backgroundColor: C.paper, paddingRight: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16.5, color: C.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}) },
  hint: { fontFamily: F.body, fontSize: 13.5, lineHeight: 19, color: C.mute, marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, borderRadius: 20, paddingHorizontal: 15, borderWidth: 1.5, borderColor: '#C9D0E4', backgroundColor: C.paper },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: C.marigoldSoft, borderTopLeftRadius: 14, borderBottomLeftRadius: 14, borderTopRightRadius: 5, borderBottomRightRadius: 5, paddingVertical: 4, paddingLeft: 9, paddingRight: 11 },
  tagHole: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.paper, borderWidth: 1.5, borderColor: '#D9A53E' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.neel, borderRadius: 12, minHeight: 42 },
  stepBtn: { width: 40, height: 42, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: F.bold, fontSize: 15.5, color: '#fff', minWidth: 30, textAlign: 'center' },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, marginBottom: 10, backgroundColor: C.paper },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#A9B1CA', alignItems: 'center', justifyContent: 'center' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 10 },
});
