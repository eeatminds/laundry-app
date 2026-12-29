// Phone notifications. They need a real phone and an Expo project id (see README); everywhere else
// this quietly does nothing and the in-app list still works.

import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { post } from './api';

let saved: string | null = null;
export const currentPushToken = () => saved;

export async function registerPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (Platform.OS === 'web' || !Device.isDevice || !projectId) return;
  try {
    const N = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('orders', { name: 'Orders', importance: N.AndroidImportance.MAX, sound: 'default', vibrationPattern: [0, 300, 200, 300] });
    }
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') status = (await N.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    saved = (await N.getExpoPushTokenAsync({ projectId })).data;
    await post('/push-token', { token: saved });
  } catch (e) {
    console.warn('Push is not available:', (e as Error).message);
  }
}

/** Calls `open(link)` when a person taps a notification. Returns a stop function. */
export async function onPushTap(open: (link: string) => void) {
  if (Platform.OS === 'web') return () => {};
  const N = await import('expo-notifications');
  N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  const sub = N.addNotificationResponseReceivedListener((r) => {
    const link = r.notification.request.content.data?.link;
    if (typeof link === 'string' && link.startsWith('/')) open(link);
  });
  return () => sub.remove();
}
