import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { AuthStackParamList } from '@/navigation/AuthNavigator';

const squadLogo = require('../../../assets/logo.png');

const schema = z.object({
  login: z.string().min(3, 'Informe CPF ou e-mail'),
  senha: z.string().min(1, 'Senha obrigatória'),
});

type FormData = z.infer<typeof schema>;
type Nav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

function formatLogin(value: string) {
  if (value.includes('@')) {
    return value.trim().toLowerCase();
  }

  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function normalizeLogin(value: string) {
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/\D/g, '');
}

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ login: rawLogin, senha }: FormData) => {
    try {
      const result = await authService.login({ login: normalizeLogin(rawLogin), senha });
      await login(result.user, result.access_token, result.refresh_token);
    } catch (err: any) {
      const msg: string =
        err?.response?.data?.error?.message ?? 'Não foi possível conectar. Tente novamente.';
      setError('senha', { message: msg });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Image source={squadLogo} style={styles.logo} resizeMode="contain" />
        </View>

        <View style={styles.form}>
          <Controller
            control={control}
            name="login"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="CPF ou e-mail"
                icon="account-outline"
                placeholder="000.000.000-00 ou voce@email.com"
                keyboardType="email-address"
                value={value}
                onBlur={onBlur}
                onChangeText={(text) => onChange(formatLogin(text))}
                error={errors.login?.message}
                autoCapitalize="none"
                autoComplete="off"
              />
            )}
          />

          <Controller
            control={control}
            name="senha"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Senha"
                icon="lock-outline"
                placeholder="••••••••"
                secure
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.senha?.message}
                autoComplete="off"
              />
            )}
          />

          <Button
            label="ENTRAR"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
            fullWidth
            size="lg"
            style={styles.btnSubmit}
          />

          <TouchableOpacity
            onPress={() => navigation.navigate('ForgotPassword')}
            style={styles.forgotLink}
          >
            <Text style={styles.forgotText}>Esqueci minha senha</Text>
          </TouchableOpacity>

          <View style={styles.registerBlock}>
            <Text style={styles.registerTitle}>Primeiro acesso</Text>
            <View style={styles.registerActions}>
              <Button
                label="Civil Legendário"
                variant="secondary"
                onPress={() => navigation.navigate('RegisterLegendario', { tipoCivil: 'legendario' })}
                fullWidth
              />
              <Button
                label="Civil Não Legendário"
                variant="ghost"
                onPress={() => navigation.navigate('RegisterNaoLegendario', { tipoCivil: 'nao_legendario' })}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  brand: { alignItems: 'center', marginBottom: spacing.xxl },
  logo: { width: 220, height: 220, marginBottom: spacing.md },
  form: { gap: spacing.md },
  btnSubmit: { marginTop: spacing.sm },
  forgotLink: { alignItems: 'center', paddingVertical: spacing.sm },
  forgotText: { color: colors.text.secondary, fontSize: 14, textDecorationLine: 'underline' },
  registerBlock: {
    marginTop: spacing.md,
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  registerTitle: { color: colors.text.secondary, fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 },
  registerActions: { gap: spacing.sm },
});
