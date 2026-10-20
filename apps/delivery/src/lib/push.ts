import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { registerPushToken } from '../api/rider';

// Show the notification banner/sound even while the app is already open —
// otherwise a rider staring at the Orders tab wouldn't notice a new
// delivery at all until they background and reopen the app.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Called once the rider is logged in. Silently does nothing on web (Expo
// push tokens aren't obtainable there) or a simulator/emulator (can't
// receive real remote push) — same as not having registered at all, the
// backend just never has a token to send to.
export async function registerForPushNotifications() {
  if (Platform.OS === 'web' || !Device.isDevice) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return;

  try {
    const { data: expoPushToken } = await Notifications.getExpoPushTokenAsync();
    await registerPushToken(expoPushToken);
  } catch {
    // Not worth surfacing to the rider — they just won't get push
    // notifications this session, same as any other best-effort feature.
  }
}
