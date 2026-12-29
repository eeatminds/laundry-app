// The moving picture on top of an order: a driver on the road, a turning washer, an iron.

import { ReactNode, useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Art, Bob, Cover, ORDER_STATUS, Spin, useLoop } from '@laundry/shared';

const Ground = ({ color }: { color: string }) => <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 74, backgroundColor: color }} />;

function Road({ back }: { back?: boolean }) {
  const v = useLoop(1500);
  const far = useLoop(9000);
  return (
    <View style={{ flex: 1, backgroundColor: '#CFE0FF', overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', bottom: 66, left: 0, transform: [{ translateX: far.interpolate({ inputRange: [0, 1], outputRange: [0, -480] }) }] }}>
        <Svg width={1440} height={130} viewBox="0 0 1440 130">
          {[0, 480, 960].map((x) => (
            <Path key={x} transform={`translate(${x} 0)`} fill="#A9BFF2" d="M0 130V66h44V40h38v90zM96 130V22h54v108zM164 130V74l28-20 28 20v56zM236 130V48h46v82zM296 130V30h34v26h26v74zM372 130V70h50V44h30v86z" />
          ))}
          {[30, 510, 990].map((x) => <Path key={x} fill="#fff" opacity={0.6} d={`M${x + 78} 34h8v10h-8zM${x + 96} 34h8v10h-8zM${x + 78} 56h8v10h-8zM${x + 96} 56h8v10h-8zM${x + 222} 62h8v10h-8zM${x + 240} 62h8v10h-8z`} />)}
        </Svg>
      </Animated.View>
      <Ground color="#4C5B8F" />
      <Animated.View style={{ position: 'absolute', bottom: 40, left: 0, flexDirection: 'row', gap: 38, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -88] }) }] }}>
        {Array.from({ length: 9 }, (_, i) => <View key={i} style={{ width: 50, height: 5, borderRadius: 3, backgroundColor: '#C9D3F2' }} />)}
      </Animated.View>
      <Bob by={3} ms={260} style={{ position: 'absolute', bottom: 34, left: '27%', transform: back ? [{ scaleX: -1 }] : [] }}><Art name="rider" size={136} width={170} /></Bob>
    </View>
  );
}
/** The washer from our drawings with a drum that really turns. */
function Washer({ size = 176 }: { size?: number }) {
  const u = size / 120;
  return (
    <Bob by={2} ms={170}>
      <View style={{ width: size, height: size }}>
        <Art name="washer" size={size} />
        <View style={{ position: 'absolute', left: 37 * u, top: 46 * u, width: 46 * u, height: 46 * u, borderRadius: 23 * u, overflow: 'hidden' }}>
          <Spin ms={1900}>
            <Svg width={46 * u} height={46 * u} viewBox="0 0 46 46">
              <Circle cx={23} cy={23} r={23} fill="#BCD2FF" /><Path d="M2 26c7-7 14-7 21 0s14 7 21 0a21 21 0 0 1-42 0z" fill="#2438C9" opacity={0.75} />
              <Rect x={10} y={24} width={15} height={11} rx={4} fill="#FFD27A" transform="rotate(-18 17 29)" /><Rect x={24} y={14} width={13} height={11} rx={4} fill="#F0607A" transform="rotate(24 30 19)" /><Circle cx={14} cy={15} r={3.2} fill="#fff" opacity={0.9} /><Circle cx={31} cy={34} r={2.4} fill="#fff" opacity={0.9} />
            </Svg>
          </Spin>
        </View>
      </View>
    </Bob>
  );
}
function Bubbles() {
  const v = useLoop(3200);
  return (
    <>{[[12, 16, 0], [24, 9, 0.35], [74, 12, 0.15], [86, 20, 0.6], [64, 7, 0.5]].map(([left, size, from], i) => (
      <Animated.View key={i} style={{ position: 'absolute', left: `${left}%`, bottom: 60 + from * 60, width: size, height: size, borderRadius: size, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.4)', opacity: v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.8, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -70 - from * 40] }) }] }} />
    ))}</>
  );
}
const Room = ({ children, wall, floor, bubbles }: { children: ReactNode; wall: string; floor: string; bubbles?: boolean }) => (
  <View style={{ flex: 1, backgroundColor: wall, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 30, overflow: 'hidden' }}><Ground color={floor} />{bubbles ? <Bubbles /> : null}{children}</View>
);

export function Scene({ o, height }: { o: any; height: number }) {
  // Said once to people who cannot see the picture.
  const said = useRef('');
  useEffect(() => { if (said.current && said.current !== o.status) AccessibilityInfo.announceForAccessibility(`Order update: ${ORDER_STATUS[o.status].label}`); said.current = o.status; }, [o.status]);
  return (
    <View style={{ height }} aria-hidden>
      {o.status === 'placed' ? <View style={{ flex: 1 }}><Cover shop={o.shop} height={height} /><View style={{ position: 'absolute', alignSelf: 'center', bottom: 30 }}><Bob><Art name="bag" size={104} /></Bob></View></View>
        : ['accepted', 'picked_up'].includes(o.status) ? <Road back={o.status === 'accepted'} />
          : ['ready', 'out_for_delivery'].includes(o.status) ? <Road />
            : ['at_shop', 'awaiting_approval'].includes(o.status) ? <Room wall="#FFE7B8" floor="#F1C876"><Bob><Art name="bag" size={150} /></Bob></Room>
              : o.status === 'processing' ? (
                o.stage === 'ironing' ? <Room wall="#D7E9E6" floor="#A7D3CC"><Bob by={7}><Art name="iron" size={164} /></Bob></Room>
                  : o.stage === 'packing' ? <Room wall="#FFE7B8" floor="#F1C876"><Bob><Art name="fold" size={160} /></Bob></Room>
                    : <Room wall="#BFD0FF" floor="#8EA6EE" bubbles><Washer /></Room>
              ) : <Room wall="#CDEEDF" floor="#93D3B8" bubbles={o.status === 'delivered'}><Bob><Art name={o.status === 'delivered' ? 'fold' : 'bag'} size={150} /></Bob></Room>}
    </View>
  );
}
