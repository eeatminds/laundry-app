// Browser version, for trying the app out. A browser only shares the location while the page is open.

import { post } from '@laundry/shared';

let watch: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let here: { lat: number; lng: number } | null = null;
let last = 0;
const send = (minGap: number) => {
  if (!here || Date.now() - last < minGap) return;
  last = Date.now();
  post('/driver/location', here).catch(() => {});
};
export async function startTracking() {
  if (watch !== null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition((p) => { here = { lat: p.coords.latitude, lng: p.coords.longitude }; send(8000); }, () => {}, { enableHighAccuracy: true });
  // The browser reports only movement. A driver who waits in one place must keep sending too.
  timer = setInterval(() => send(50000), 60000);
}
export async function stopTracking() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  clearInterval(timer);
  watch = null;
}
