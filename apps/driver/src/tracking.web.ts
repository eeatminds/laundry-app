// Browser version, for trying the app out. A browser only shares the location while the page is open.

import { post } from '@laundry/shared';

let watch: number | null = null;
let last = 0;
export async function startTracking() {
  if (watch !== null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition((p) => {
    if (Date.now() - last < 8000) return;
    last = Date.now();
    post('/driver/location', { lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => {});
  }, () => {}, { enableHighAccuracy: true });
}
export async function stopTracking() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
}
