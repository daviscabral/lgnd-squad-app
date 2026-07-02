import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { ProntidaoMissoesScreen } from '@/screens/prontidao/ProntidaoMissoesScreen';
import { MissaoHumanitariaEntryScreen } from '@/screens/missao-humanitaria/MissaoHumanitariaEntryScreen';
import { MissaoIdentificacaoScreen } from '@/screens/missao-humanitaria/MissaoIdentificacaoScreen';
import { MissaoVoluntarioFormScreen } from '@/screens/missao-humanitaria/MissaoVoluntarioFormScreen';
import { MissaoStatusScreen } from '@/screens/missao-humanitaria/MissaoStatusScreen';

export type ProntidaoStackParamList = {
  ProntidaoMissoes: undefined;
  // Entry point for a specific mission. temVagas=false means open check-in (no candidacy required).
  MissaoEntry: { eventoId: number; internacional?: boolean; missaoNome?: string; temVagas?: boolean };
  MissaoIdentificacao: { eventoId?: number; internacional?: boolean } | undefined;
  MissaoForm: {
    step?: number;
    eventoId?: number;
    internacional?: boolean;
    prefillUsuario?: Record<string, unknown>;
  } | undefined;
  MissaoStatus: { eventoId?: number; internacional?: boolean; missaoNome?: string } | undefined;
};

const Stack = createNativeStackNavigator<ProntidaoStackParamList>();

const screenOptions = {
  headerStyle:  { backgroundColor: colors.background.surface },
  headerTintColor: colors.text.primary,
  headerShown:  false,
  contentStyle: { backgroundColor: colors.background.primary },
} as const;

export function ProntidaoNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="ProntidaoMissoes"    component={ProntidaoMissoesScreen} />
      <Stack.Screen name="MissaoEntry"         component={MissaoHumanitariaEntryScreen} />
      <Stack.Screen name="MissaoIdentificacao" component={MissaoIdentificacaoScreen} />
      <Stack.Screen name="MissaoForm"          component={MissaoVoluntarioFormScreen} />
      <Stack.Screen name="MissaoStatus"        component={MissaoStatusScreen} />
    </Stack.Navigator>
  );
}
