import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { initHakunaStore } from '@/store/hakuna.store';
import { canAccessHakunaMedical, useAuthStore } from '@/store/auth.store';
import { HakunaSyncScreen } from '@/screens/hakuna/HakunaSyncScreen';
import { HakunaListScreen } from '@/screens/hakuna/HakunaListScreen';
import { HakunaScanScreen } from '@/screens/hakuna/HakunaScanScreen';
import { HakunaProntuarioScreen } from '@/screens/hakuna/HakunaProntuarioScreen';
import { HakunaAtendimentoScreen } from '@/screens/hakuna/HakunaAtendimentoScreen';
import { HakunaDocumentosScreen } from '@/screens/hakuna/HakunaDocumentosScreen';
import { HakunaDocumentoReviewScreen } from '@/screens/hakuna/HakunaDocumentoReviewScreen';
import { HakunaCreateProntuarioScreen } from '@/screens/hakuna/HakunaCreateProntuarioScreen';

export type HakunaStackParamList = {
  HakunaSync: undefined;
  HakunaList: undefined;
  HakunaScan: undefined;
  HakunaDocumentos: undefined;
  HakunaDocumentoReview: { documentId: number };
  HakunaProntuario: { prontuarioId: number };
  HakunaAtendimento: { prontuarioId: number };
  HakunaCreateProntuario: { prontuarioId?: number } | undefined;
};

const Stack = createNativeStackNavigator<HakunaStackParamList>();

const screenOptions = {
  headerStyle: { backgroundColor: colors.background.surface },
  headerTintColor: colors.text.primary,
  headerTitleStyle: { color: colors.text.primary, fontWeight: '600' as const },
  headerBackButtonDisplayMode: 'minimal' as const,
  headerBackTitleVisible: false,
  contentStyle: { backgroundColor: colors.background.primary },
};

export function HakunaNavigator() {
  const user = useAuthStore((state) => state.user);
  const hasHakunaMedical = canAccessHakunaMedical(user);

  useEffect(() => {
    initHakunaStore();
  }, []);

  return (
    <Stack.Navigator
      screenOptions={screenOptions}
      initialRouteName="HakunaSync"
    >
      <Stack.Screen
        name="HakunaSync"
        component={HakunaSyncScreen}
        options={{ title: 'Hakuna · FIRE', headerShown: false }}
      />
      <Stack.Screen
        name="HakunaDocumentos"
        component={HakunaDocumentosScreen}
        options={{ title: 'Validação FIRE' }}
      />
      <Stack.Screen
        name="HakunaDocumentoReview"
        component={HakunaDocumentoReviewScreen}
        options={{ title: 'Revisar documento' }}
      />
      {hasHakunaMedical ? (
        <>
          <Stack.Screen
            name="HakunaList"
            component={HakunaListScreen}
            options={{ title: 'Prontuários' }}
          />
          <Stack.Screen
            name="HakunaScan"
            component={HakunaScanScreen}
            options={{ title: 'Escanear Pulseira', headerTransparent: true, headerTitle: '' }}
          />
          <Stack.Screen
            name="HakunaProntuario"
            component={HakunaProntuarioScreen}
            options={{ title: 'Prontuário' }}
          />
          <Stack.Screen
            name="HakunaAtendimento"
            component={HakunaAtendimentoScreen}
            options={{ title: 'Registrar Atendimento' }}
          />
          <Stack.Screen
            name="HakunaCreateProntuario"
            component={HakunaCreateProntuarioScreen}
            options={{ title: 'Criar Prontuário' }}
          />
        </>
      ) : null}
    </Stack.Navigator>
  );
}
