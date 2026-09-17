import React, { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAuthStore } from '@/store/auth.store';
import { useProntidaoIntentStore } from '@/store/prontidao-intent.store';
import { useAppVersionCheck } from '@/hooks/useAppVersionCheck';
import { ForceUpdateScreen } from '@/screens/system/ForceUpdateScreen';
import { SoftUpdateBanner } from '@/components/system/SoftUpdateBanner';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { ConfiguracoesScreen } from '@/screens/configuracoes/ConfiguracoesScreen';
import { MeusDocumentosScreen } from '@/screens/documentos/MeusDocumentosScreen';
import { ProntidaoNavigator } from './ProntidaoNavigator';
import { colors } from '@/theme/colors';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();

export function RootNavigator() {
  const { i18n } = useTranslation();
  const { isAuthenticated, isLoading, restoreSession } = useAuthStore();
  const pendingAuthIntent = useProntidaoIntentStore((state) => state.pendingAuthIntent);
  const clearPendingAuthIntent = useProntidaoIntentStore((state) => state.clearPendingAuthIntent);
  const versionCheck = useAppVersionCheck();

  useEffect(() => {
    restoreSession();
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !pendingAuthIntent || !navigationRef.isReady()) {
      return;
    }

    (navigationRef as any).navigate('ProntidaoFlow', {
      screen: 'MissaoEntry',
      params: pendingAuthIntent,
    });
    clearPendingAuthIntent();
  }, [clearPendingAuthIntent, isAuthenticated, pendingAuthIntent]);

  if (versionCheck.status === 'hard') {
    return <ForceUpdateScreen storeUrl={versionCheck.storeUrl} />;
  }

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background.primary, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <>
      {versionCheck.status === 'soft' && <SoftUpdateBanner storeUrl={versionCheck.storeUrl} />}
      <NavigationContainer
        ref={navigationRef}
        key={i18n.resolvedLanguage ?? i18n.language}
        theme={{
          dark: true,
          colors: {
            primary: colors.brand.primary,
            background: colors.background.primary,
            card: colors.background.surface,
            text: colors.text.primary,
            border: colors.border,
            notification: colors.brand.accent,
          },
        }}
      >
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isAuthenticated ? (
            <>
              <Stack.Screen name="App" component={AppNavigator} />
              <Stack.Screen
                name="Configuracoes"
                component={ConfiguracoesScreen}
                options={{
                  headerShown: true,
                  headerStyle: { backgroundColor: colors.background.surface },
                  headerTintColor: colors.text.primary,
                  headerTitleStyle: { color: colors.text.primary, fontWeight: '600' },
                }}
              />
              <Stack.Screen
                name="MeusDocumentos"
                component={MeusDocumentosScreen}
                options={{
                  headerShown: true,
                  headerStyle: { backgroundColor: colors.background.surface },
                  headerTintColor: colors.text.primary,
                  headerTitleStyle: { color: colors.text.primary, fontWeight: '600' },
                }}
              />
            </>
          ) : (
            <Stack.Screen name="Auth" component={AuthNavigator} />
          )}
          <Stack.Screen name="ProntidaoFlow" component={ProntidaoNavigator} />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}
