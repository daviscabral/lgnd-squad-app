import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Sentry from '@sentry/react-native';
import { RootNavigator } from '@/navigation/RootNavigator';
import '@/i18n';

Sentry.init({
  dsn: 'https://e22456a70cc18f1bfef689a1881a11ee@o4511176233844736.ingest.us.sentry.io/4511176240988160',
  sendDefaultPii: true,
  tracesSampleRate: __DEV__ ? 1 : 0.2,
  enableAutoSessionTracking: true,
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <RootNavigator />
    </QueryClientProvider>
  );
}

export default Sentry.wrap(App);
