import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as Application from 'expo-application';

import { appVersionService, AppVersionMode } from '@/services/appVersion.service';

export interface AppVersionCheckResult {
  isLoading: boolean;
  status: 'ok' | 'soft' | 'hard';
  storeUrl: string;
}

function parseVersion(version: string): number[] {
  return version
    .split('.')
    .map((part) => parseInt(part, 10))
    .map((part) => (Number.isNaN(part) ? 0 : part));
}

function isVersionBelowMinimum(currentVersion: string, minVersion: string): boolean {
  const current = parseVersion(currentVersion);
  const minimum = parseVersion(minVersion);
  const length = Math.max(current.length, minimum.length);

  for (let i = 0; i < length; i += 1) {
    const currentPart = current[i] ?? 0;
    const minimumPart = minimum[i] ?? 0;

    if (currentPart !== minimumPart) {
      return currentPart < minimumPart;
    }
  }

  return false;
}

export function useAppVersionCheck(): AppVersionCheckResult {
  const query = useQuery({
    queryKey: ['app-version-config'],
    queryFn: appVersionService.fetchConfig,
    staleTime: 5 * 60_000,
    retry: false,
  });

  return useMemo(() => {
    const config = query.data;
    if (!config) {
      return { isLoading: query.isLoading, status: 'ok', storeUrl: '' };
    }

    const platformConfig = Platform.OS === 'ios' ? config.ios : config.android;
    const currentVersion = Application.nativeApplicationVersion;
    const mode: AppVersionMode = platformConfig.mode;

    if (!currentVersion) {
      return { isLoading: false, status: 'ok', storeUrl: platformConfig.store_url };
    }

    const belowMinimum = mode !== 'none' && isVersionBelowMinimum(currentVersion, platformConfig.min_version);

    return {
      isLoading: false,
      status: belowMinimum ? (mode as 'soft' | 'hard') : 'ok',
      storeUrl: platformConfig.store_url,
    };
  }, [query.data, query.isLoading]);
}
