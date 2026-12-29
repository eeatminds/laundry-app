// Order progress drawn as a care label: each step is a laundry symbol, filled in when done.

import { View } from 'react-native';
import { C, F, Icon, Row, T } from '@laundry/shared';

const STEPS = [
  { icon: 'hanger', label: 'Pickup' }, { icon: 'wash', label: 'Wash' }, { icon: 'iron', label: 'Finish' }, { icon: 'bike', label: 'Return' }, { icon: 'check', label: 'Done' },
];
/** How many steps are finished, and which one is running. */
export function progress(status: string, stage = '') {
  if (status === 'delivered') return 5;
  if (['ready', 'out_for_delivery'].includes(status)) return 3;
  if (status === 'processing') return ['ironing', 'packing'].includes(stage) ? 2 : 1;
  if (['at_shop', 'awaiting_approval'].includes(status)) return 1;
  return 0;
}
export function CareTrack({ status, stage }: { status: string; stage?: string }) {
  const at = progress(status, stage);
  return (
    <Row gap={0} style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 12, overflow: 'hidden', backgroundColor: C.paper }}>
      {STEPS.map((s, i) => {
        const done = i < at;
        const now = i === at;
        const color = done ? '#fff' : now ? C.neel : '#A7AFC8';
        return (
          <View key={s.label} accessible accessibilityLabel={`${s.label}: ${done ? 'done' : now ? 'now' : 'later'}`} style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 9, backgroundColor: done ? C.neel : now ? C.neelSoft : C.paper, borderRightWidth: i < 4 ? 1.5 : 0, borderRightColor: done ? '#5061DC' : C.line }}>
            <Icon name={s.icon} size={25} color={color} />
            <T v="small" color={done ? '#fff' : now ? C.neelDark : C.mute} style={{ fontSize: 12.5, lineHeight: 16, fontFamily: now ? F.bold : F.medium }}>{s.label}</T>
          </View>
        );
      })}
    </Row>
  );
}
