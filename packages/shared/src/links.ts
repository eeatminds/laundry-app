import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform, Share } from 'react-native';
import { server } from './api';

const open = (url: string) => Linking.openURL(url).catch(() => {});
export const openLink = open;
export const call = (phone: string) => open(`tel:${phone.length === 10 ? `+91${phone}` : phone}`);
/** Turn-by-turn directions in the phone's map app. */
export const directions = (p: { lat: number; lng: number }) => open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=two-wheeler`);

/** Opens the payment page and resolves when the person is back. On the web this page is replaced. */
export async function pay(path: string, returnTo: string) {
  if (Platform.OS === 'web') {
    const base = (Constants.expoConfig?.experiments as any)?.baseUrl || '';
    window.location.assign(`${server()}${path}?return=${encodeURIComponent(base + returnTo)}`);
    return new Promise<void>(() => {});
  }
  await WebBrowser.openBrowserAsync(`${server()}${path}`);
}
export async function share(message: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web' && !(navigator as any).share) {
      await navigator.clipboard.writeText(message);
      return 'copied';
    }
    await Share.share({ message });
    return 'shared';
  } catch { return 'failed'; }
}
