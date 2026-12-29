// The bell that rings (and shakes the phone) until a new order or trip is answered.

import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect } from 'react';
import { Platform, Vibration } from 'react-native';

export function useRing(on: boolean) {
  const player = useAudioPlayer(require('../assets/ring.wav'));
  useEffect(() => {
    // A new order must be heard even with the iPhone's silent switch on.
    if (Platform.OS !== 'web') setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!on) return;
    player.loop = true;
    // A browser refuses sound until the person has touched the page once.
    try { Promise.resolve(player.play() as any).catch(() => {}); } catch { /* no sound, the pop-up is still there */ }
    Vibration.vibrate([0, 500, 300, 500, 900], true);
    return () => {
      Vibration.cancel();
      try { player.pause(); player.seekTo(0).catch(() => {}); } catch { /* the player is already gone */ }
    };
  }, [on, player]);
}
