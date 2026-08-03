import { api } from './api';

export type AppVersionMode = 'none' | 'soft' | 'hard';

export interface AppVersionPlatformConfig {
  min_version: string;
  mode: AppVersionMode;
  store_url: string;
}

export interface AppVersionConfig {
  ios: AppVersionPlatformConfig;
  android: AppVersionPlatformConfig;
}

export const appVersionService = {
  async fetchConfig(): Promise<AppVersionConfig> {
    const { data } = await api.get<{ ok: boolean; data: { app_version: AppVersionConfig } }>(
      '/public/app-version',
    );
    return data.data.app_version;
  },
};
