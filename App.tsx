import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Sentry from '@sentry/react-native';
import { RootNavigator } from '@/navigation/RootNavigator';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { queryClient } from '@/lib/queryClient';
import '@/i18n';

Sentry.init({
  dsn: 'https://e22456a70cc18f1bfef689a1881a11ee@o4511176233844736.ingest.us.sentry.io/4511176240988160',
  sendDefaultPii: true,
  tracesSampleRate: __DEV__ ? 1 : 0.2,
  enableAutoSessionTracking: true,
});

function AppInner() {
  usePushNotifications();
  return (
    <>
      <StatusBar style="light" />
      <RootNavigator />
    </>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppInner />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default Sentry.wrap(App);
