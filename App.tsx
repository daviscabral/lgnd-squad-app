import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Sentry from '@sentry/react-native';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useActiveEvento } from '@/hooks/useActiveEvento';
import { useDynamicAppIcon } from '@/hooks/useDynamicAppIcon';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { queryClient } from '@/lib/queryClient';
import '@/i18n';

const SENSITIVE_KEYS = [
  'cpf', 'documento_numero', 'documento_tipo', 'nascimento', 'endereco',
  'end_rua', 'end_numero', 'end_complemento', 'end_bairro', 'end_cidade', 'end_cep',
  'alergias', 'problemas_saude', 'comorbidades_detalhe', 'cirurgias_detalhe',
  'medicacao_continua_detalhe', 'traumas_quais', 'contato_emerg_nome', 'contato_emerg_tel',
  'senha', 'password', 'access_token', 'refresh_token',
];

function scrubSensitiveData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(scrubSensitiveData);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, val]) => [
        key,
        SENSITIVE_KEYS.includes(key.toLowerCase()) ? '[Filtered]' : scrubSensitiveData(val),
      ]),
    );
  }
  return value;
}

Sentry.init({
  dsn: 'https://e22456a70cc18f1bfef689a1881a11ee@o4511176233844736.ingest.us.sentry.io/4511176240988160',
  // PII (IP, request/user data) must not be sent by default — this app handles
  // CPF and health data; scrub known-sensitive keys as defense in depth too.
  sendDefaultPii: false,
  tracesSampleRate: __DEV__ ? 1 : 0.2,
  enableAutoSessionTracking: true,
  beforeSend(event) {
    return scrubSensitiveData(event) as typeof event;
  },
});

function AppInner() {
  usePushNotifications();
  useActiveEvento();
  useDynamicAppIcon();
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
