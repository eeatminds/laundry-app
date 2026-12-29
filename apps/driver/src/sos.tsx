import { useState } from 'react';
import { Pressable } from 'react-native';
import { Btn, C, call, Icon, Notice, post, Sheet, T, useAction, useSession, whereAmI } from '@laundry/shared';

/** Emergency button: tells the office where the driver is, and opens a call to 112. */
export function Sos() {
  const { config } = useSession();
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const alert = () => run(async () => {
    const here = await Promise.race([whereAmI().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 4000))]);
    await post('/driver/sos', here || {});
    setSent(true);
  });
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Emergency help" onPress={() => { setSent(false); setOpen(true); }} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.rose, borderRadius: 20, paddingHorizontal: 14, minHeight: 40 }}><Icon name="shield" color="#fff" size={18} /><T v="strong" color="#fff">SOS</T></Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title="Emergency">
        <T style={{ marginBottom: 14 }}>In danger or hurt? Call 112 first.</T>
        <Btn title="Call 112" icon="phone" onPress={() => call('112')} style={{ backgroundColor: C.rose }} />
        {sent ? <Notice tone="green" icon="check" text="Our office has your alert and your last known place." /> : <Btn title="Alert our office" kind="danger" onPress={alert} loading={Boolean(busy)} style={{ marginTop: 10 }} />}
        {config?.supportPhone ? <Btn title="Call our office" kind="ghost" onPress={() => call(config.supportPhone)} /> : null}
      </Sheet>
    </>
  );
}
