// Location sharing while the driver is online. On Android it runs as a visible foreground service,
// so it keeps working when the screen is off or Google Maps is open.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { C, getToken, loadServer, post, setToken } from '@laundry/shared';

const TASK = 'driver-location';

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  if (!getToken()) {
    // The system can start this without opening the app, so the login has to be read again.
    const saved = await AsyncStorage.getItem('token.driver');
    if (!saved) return stopTracking();
    setToken(saved);
    await loadServer();
  }
  const { latitude: lat, longitude: lng } = data.locations[data.locations.length - 1].coords;
  const r = await post('/driver/location', { lat, lng }).catch(() => null);
  if (r && !r.online) await stopTracking();
});

export async function startTracking() {
  if (Platform.OS === 'ios') await Location.requestBackgroundPermissionsAsync().catch(() => {});
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) return;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 25, showsBackgroundLocationIndicator: true, pausesUpdatesAutomatically: false,
    foregroundService: { notificationTitle: 'You are online', notificationBody: 'Your location is shared so you can get trips.', notificationColor: C.marigold },
  });
}
export async function stopTracking() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK);
}
