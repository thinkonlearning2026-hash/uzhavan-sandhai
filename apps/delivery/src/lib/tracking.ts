import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { setAuthToken } from '../api/client';
import { setOnline } from '../api/rider';

export const TOKEN_KEY = 'fb_rider_token';
const TASK = 'rider-location';
const INTERVAL_MS = 25000;

// Shares the rider's position with the customer while they're online. It has
// to keep going when the rider switches to Google Maps to navigate, which is
// exactly when the customer is watching, so on a phone this runs as a
// location service with a visible notification rather than a timer in a screen.
if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    const last = data?.locations?.at(-1);
    if (error || !last) return;
    // The system may have restarted the app just for this, with no screens
    // open, so the login has to be loaded here.
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setAuthToken(token);
    await setOnline({ online: true, lat: last.coords.latitude, lng: last.coords.longitude }).catch(() => {});
  });
}

let webTimer: ReturnType<typeof setInterval> | null = null;

// Returns false when the rider hasn't allowed location.
export async function startTracking(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return false;
  if (Platform.OS === 'web') {
    if (webTimer) clearInterval(webTimer);
    webTimer = setInterval(async () => {
      const pos = await Location.getCurrentPositionAsync({}).catch(() => null);
      if (pos) setOnline({ online: true, lat: pos.coords.latitude, lng: pos.coords.longitude }).catch(() => {});
    }, INTERVAL_MS);
    return true;
  }
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) return true;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: INTERVAL_MS,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'You are online',
      notificationBody: 'Customers can see where their delivery is.',
      notificationColor: '#16A34A',
    },
  });
  return true;
}

export async function stopTracking() {
  if (webTimer) clearInterval(webTimer);
  webTimer = null;
  if (Platform.OS !== 'web' && (await Location.hasStartedLocationUpdatesAsync(TASK))) {
    await Location.stopLocationUpdatesAsync(TASK);
  }
}
