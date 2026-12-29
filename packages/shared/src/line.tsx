// The washing line: offers hang from it with wooden pegs. This is the app's own mark.

import { Children, ReactNode } from 'react';
import { ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

const GAP = 14;
const Peg = ({ x, turn }: { x: number; turn: number }) => (
  <>
    <Rect x={x - 4.5} y={7} width={9} height={24} rx={2.6} fill="#E9B872" transform={`rotate(${turn} ${x} 19)`} />
    <Path d={`M${x} 8.500v21`} stroke="#A9712B" strokeWidth={1.4} transform={`rotate(${turn} ${x} 19)`} />
    <Rect x={x - 5.5} y={14.5} width={11} height={3.4} rx={1.7} fill="#8D97B5" transform={`rotate(${turn} ${x} 19)`} />
  </>
);
/** One stretch of rope with two pegs. */
export const Rope = ({ width, color = '#fff', pegs = true }: { width: number; color?: string; pegs?: boolean }) => (
  <Svg width={width} height={34} viewBox={`0 0 ${width} 34`}>
    <Path d={`M0 8Q${width / 2} ${8 + Math.min(10, width / 12)} ${width} 8`} stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {pegs ? <><Peg x={34} turn={-5} /><Peg x={width - 34} turn={5} /></> : null}
  </Svg>
);
/** Cards side by side on one line. `width` is the width of each card. */
export function Washline({ children, width, color, pad = 16, style }: { children: ReactNode; width: number; color?: string; pad?: number; style?: StyleProp<ViewStyle> }) {
  const cards = Children.toArray(children);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, style]} contentContainerStyle={{ paddingRight: pad }} decelerationRate="fast" snapToInterval={width + GAP}>
      <Rope width={pad - GAP / 2} color={color} pegs={false} />
      {cards.map((c, i) => (
        <View key={i} style={{ width: width + GAP }}>
          <Rope width={width + GAP} color={color} />
          <View style={{ width, marginLeft: GAP / 2, marginTop: -8, flex: 1, zIndex: -1, transform: [{ rotate: i % 2 ? '0.7deg' : '-0.7deg' }] }}>{c}</View>
        </View>
      ))}
      <Rope width={40} color={color} pegs={false} />
    </ScrollView>
  );
}
