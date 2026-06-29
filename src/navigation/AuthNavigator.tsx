import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '@/screens/auth/LoginScreen';
import { ForgotPasswordScreen } from '@/screens/auth/ForgotPasswordScreen';
import { RegisterCivilScreen } from '@/screens/auth/RegisterCivilScreen';

export type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: undefined;
  RegisterLegendario: { tipoCivil: 'legendario' };
  RegisterNaoLegendario: { tipoCivil: 'nao_legendario' };
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login"          component={LoginScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen
        name="RegisterLegendario"
        component={RegisterCivilScreen}
        initialParams={{ tipoCivil: 'legendario' }}
      />
      <Stack.Screen
        name="RegisterNaoLegendario"
        component={RegisterCivilScreen}
        initialParams={{ tipoCivil: 'nao_legendario' }}
      />
    </Stack.Navigator>
  );
}
