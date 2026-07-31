import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/colors';
import { MissoesScreen } from '@/screens/pessoas/MissoesScreen';
import { MissaoDetailScreen } from '@/screens/pessoas/missoes/MissaoDetailScreen';
import { MissaoKanbanScreen } from '@/screens/pessoas/missoes/MissaoKanbanScreen';

export type MissoesStackParamList = {
  MissoesList: { editMissaoId?: number; editEquipeId?: number } | undefined;
  MissaoDetail: { missaoId: number; managementMode?: boolean };
  MissaoKanban: undefined;
};

const Stack = createNativeStackNavigator<MissoesStackParamList>();

const screenOptions = {
  headerStyle: { backgroundColor: colors.background.surface },
  headerTintColor: colors.text.primary,
  headerTitleStyle: { color: colors.text.primary, fontWeight: '600' as const },
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: colors.background.primary },
};

export function MissoesNavigator() {
  const { t } = useTranslation();

  return (
    <Stack.Navigator screenOptions={screenOptions} initialRouteName="MissoesList">
      <Stack.Screen
        name="MissoesList"
        component={MissoesScreen}
        options={{ headerShown: false, title: t('nav.missions') }}
      />
      <Stack.Screen
        name="MissaoDetail"
        component={MissaoDetailScreen}
        options={{ title: t('missoes.detail.title') }}
      />
      <Stack.Screen
        name="MissaoKanban"
        component={MissaoKanbanScreen}
        options={{ title: t('missoes.kanban.title') }}
      />
    </Stack.Navigator>
  );
}
