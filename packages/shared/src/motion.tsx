// Movement used in both apps. Everything here stands still when the phone asks for less motion.

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, PanResponder, Platform, StyleProp, StyleSheet, Text, Vibration, View, ViewStyle } from 'react-native';
import { Icon } from './icons';
import { C, F } from './theme';

export function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub?.remove?.();
  }, []);
  return still;
}
const native = Platform.OS !== 'web';

/** A value that runs 0 → 1 again and again, or 0 → 1 → 0 with `back`. */
export function useLoop(ms: number, { back = false, on = true }: { back?: boolean; on?: boolean } = {}) {
  const v = useRef(new Animated.Value(0)).current;
  const still = useStill();
  useEffect(() => {
    if (still || !on) { v.setValue(0); return; }
    const go = (to: number) => Animated.timing(v, { toValue: to, duration: ms, easing: back ? Easing.inOut(Easing.quad) : Easing.linear, useNativeDriver: native });
    const loop = Animated.loop(back ? Animated.sequence([go(1), go(0)]) : go(1));
    loop.start();
    return () => { loop.stop(); v.setValue(0); };
  }, [v, ms, back, still, on]);
  return v;
}
export function Spin({ children, ms = 2600, on = true, style }: { children: ReactNode; ms?: number; on?: boolean; style?: StyleProp<ViewStyle> }) {
  const v = useLoop(ms, { on });
  return <Animated.View style={[style, { transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>{children}</Animated.View>;
}
export function Bob({ children, by = 5, ms = 900, style }: { children: ReactNode; by?: number; ms?: number; style?: StyleProp<ViewStyle> }) {
  const v = useLoop(ms, { back: true });
  return <Animated.View style={[style, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -by] }) }] }]}>{children}</Animated.View>;
}

/** Slides up and fades in when it appears. */
export function Appear({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 320, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }, [v, delay]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>;
}

/** Grey blocks in the shape of what is loading. */
export function Skeleton({ rows = 3, height = 120, style }: { rows?: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const v = useLoop(800, { back: true });
  return (
    <Animated.View accessibilityLabel="Loading" style={[{ gap: 12, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) }, style]}>
      {Array.from({ length: rows }, (_, i) => <View key={i} style={{ height, borderRadius: 18, backgroundColor: '#E1E6F4' }} />)}
    </Animated.View>
  );
}

/** Slide to confirm: used where a wrong tap would matter, for example "Picked up". Enter or a screen reader also works. */
export function SlideBtn({ title, onDone, loading, disabled, tone = 'green' }: { title: string; onDone: () => void; loading?: boolean; disabled?: boolean; tone?: 'green' | 'blue' | 'gold' }) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const end = Math.max(1, width - KNOB - 8);
  const live = useRef({ end, onDone, off: false });
  live.current = { end, onDone, off: Boolean(loading || disabled) };
  const home = () => Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
  const wasBusy = useRef(false);
  // After the request ends the knob goes back, so a failed step can be tried again.
  useEffect(() => { if (wasBusy.current && !loading) home(); wasBusy.current = Boolean(loading); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = () => {
    if (live.current.off) return;
    Vibration.vibrate(30);
    Animated.timing(x, { toValue: live.current.end, duration: 90, useNativeDriver: false }).start(() => { live.current.onDone(); if (!wasBusy.current) setTimeout(() => { if (!wasBusy.current) home(); }, 700); });
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !live.current.off,
    onMoveShouldSetPanResponder: (_, g) => !live.current.off && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(live.current.end, g.dx))),
    onPanResponderRelease: (_, g) => {
      if (g.dx > live.current.end * 0.72) finish();
      else if (Math.abs(g.dx) < 6) Animated.sequence([Animated.timing(x, { toValue: 46, duration: 160, useNativeDriver: false }), Animated.spring(x, { toValue: 0, useNativeDriver: false })]).start();
      else home();
    },
    onPanResponderTerminate: home,
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [bg, fg, knob] = { green: [C.leaf, '#fff', C.leaf], blue: [C.neel, '#fff', C.neel], gold: [C.marigold, C.ink, C.marigoldInk] }[tone];
  const pale = '#C3CADF';
  const keys: any = native ? {} : { onKeyDown: (e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } }, tabIndex: 0 };
  return (
    <View
      accessible accessibilityRole="button" accessibilityLabel={title} accessibilityHint="Slide to the right to confirm" accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(loading) }}
      accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={finish} onAccessibilityTap={finish} {...keys}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}
      style={[s.track, { backgroundColor: disabled ? pale : bg }, !native && ({ touchAction: 'pan-y', cursor: 'grab', userSelect: 'none' } as any)]}
    >
      <Text style={[s.text, { color: disabled ? C.ink : fg }]} numberOfLines={1}>{title}</Text>
      <Animated.View style={[s.knob, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }) }] }]}>{loading ? <ActivityIndicator color={knob} /> : <Row2 color={disabled ? pale : knob} />}</Animated.View>
    </View>
  );
}
const Row2 = ({ color }: { color: string }) => <View style={{ flexDirection: 'row' }}><Icon name="next" size={20} color={color} weight={3} /><View style={{ marginLeft: -11, opacity: 0.5 }}><Icon name="next" size={20} color={color} weight={3} /></View></View>;
const KNOB = 52;
const s = StyleSheet.create({
  track: { height: 60, borderRadius: 18, justifyContent: 'center', padding: 4 },
  text: { fontFamily: F.bold, fontSize: 17.5, textAlign: 'center', paddingLeft: KNOB + 12, paddingRight: 16 },
  knob: { position: 'absolute', left: 4, width: KNOB, height: KNOB, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
