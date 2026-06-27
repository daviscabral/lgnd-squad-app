import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '@/theme/colors';
import { MissaoHumanitariaEntryScreen } from '@/screens/missao-humanitaria/MissaoHumanitariaEntryScreen';
import { MissaoIdentificacaoScreen } from '@/screens/missao-humanitaria/MissaoIdentificacaoScreen';
import { MissaoVoluntarioFormScreen } from '@/screens/missao-humanitaria/MissaoVoluntarioFormScreen';
import { MissaoStatusScreen } from '@/screens/missao-humanitaria/MissaoStatusScreen';

export type MissaoHumanitariaStackParamList = {
  MissaoEntry: { eventoId?: number } | undefined;
  MissaoIdentificacao: { eventoId?: number; internacional?: boolean } | undefined;
  MissaoForm: {
    step?: number;
    eventoId?: number;
    internacional?: boolean;
    prefillUsuario?: Record<string, unknown>;
  } | undefined;
  MissaoStatus: undefined;
};

const Stack = createNativeStackNavigator<MissaoHumanitariaStackParamList>();

const screenOptions = {
  headerStyle:       { backgroundColor: colors.background.surface },
  headerTintColor:   colors.text.primary,
  headerShown:       false,
  contentStyle:      { backgroundColor: colors.background.primary },
} as const;

export function MissaoHumanitariaNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="MissaoEntry"         component={MissaoHumanitariaEntryScreen} />
      <Stack.Screen name="MissaoIdentificacao" component={MissaoIdentificacaoScreen} />
      <Stack.Screen name="MissaoForm"          component={MissaoVoluntarioFormScreen} />
      <Stack.Screen name="MissaoStatus"        component={MissaoStatusScreen} />
    </Stack.Navigator>
  );
}
