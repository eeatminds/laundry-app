import * as Location from 'expo-location';

export async function whereAmI(): Promise<{ lat: number; lng: number }> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Allow location for this app to use your current place.');
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: p.coords.latitude, lng: p.coords.longitude };
}
