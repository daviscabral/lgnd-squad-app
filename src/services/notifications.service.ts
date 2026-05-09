import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export type PushPermissionStatus = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export async function requestPushPermission(): Promise<PushPermissionStatus> {
  if (!Device.isDevice) {
    return 'unavailable';
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return 'granted';

  const { status } = await Notifications.requestPermissionsAsync();
  return status as PushPermissionStatus;
}

export async function getExpoPushToken(): Promise<string | null> {
  if (!Device.isDevice) return null;

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({
      projectId: 'c1ce8f74-0932-4d62-8bf2-c870ed021f92',
    });
    return data;
  } catch {
    return null;
  }
}

export async function registerForPushNotifications(): Promise<string | null> {
  const status = await requestPushPermission();
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notificações',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#C8102E',
    });
  }

  return getExpoPushToken();
}
