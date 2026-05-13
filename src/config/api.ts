import { Platform } from 'react-native';

const DEFAULT_API_URL = 'https://squad.borri.com.br/api/v1';

function normalizeDevAndroidUrl(url: string): string {
  if (!__DEV__ || Platform.OS !== 'android') return url;

  return url
    .replace('://localhost', '://10.0.2.2')
    .replace('://127.0.0.1', '://10.0.2.2');
}

const platformApiUrl = Platform.select({
  ios: process.env.EXPO_PUBLIC_API_URL_IOS,
  android: process.env.EXPO_PUBLIC_API_URL_ANDROID,
  default: undefined,
});

export const API_URL = normalizeDevAndroidUrl(
  platformApiUrl ?? process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL,
);
