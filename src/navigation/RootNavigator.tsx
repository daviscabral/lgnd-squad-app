import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAuthStore } from '@/store/auth.store';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { ConfiguracoesScreen } from '@/screens/configuracoes/ConfiguracoesScreen';
import { ProntidaoNavigator } from './ProntidaoNavigator';
import { colors } from '@/theme/colors';

const Stack = createNativeStackNavigator();

export function RootNavigator() {
  const { i18n } = useTranslation();
  const { isAuthenticated, isLoading, restoreSession } = useAuthStore();

  useEffect(() => {
    restoreSession();
  }, []);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background.primary, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer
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
            <Stack.Screen name="ProntidaoFlow" component={ProntidaoNavigator} />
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
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
