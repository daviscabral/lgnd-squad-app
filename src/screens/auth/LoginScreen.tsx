import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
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

// ── Validation ────────────────────────────────────────────────────

const schema = z.object({
  cpf:   z.string().min(11, 'CPF inválido').max(14),
  senha: z.string().min(1, 'Senha obrigatória'),
});

type FormData = z.infer<typeof schema>;

// Strip non-digits from CPF before sending
function cleanCpf(cpf: string) {
  return cpf.replace(/\D/g, '');
}

// Format CPF display: 000.000.000-00
function formatCpf(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

// ── Screen ────────────────────────────────────────────────────────

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

export function LoginScreen() {
  const insets    = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const login     = useAuthStore((s) => s.login);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ cpf, senha }: FormData) => {
    try {
      const result = await authService.login({ cpf: cleanCpf(cpf), senha });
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
        {/* Logo / Brand */}
        <View style={styles.brand}>
          <View style={styles.emblem}>
            <Text style={styles.emblemText}>FIRE</Text>
          </View>
          <Text style={styles.title}>LGND Squad</Text>
          <Text style={styles.subtitle}>Força Imediata de Resgate Espiritual</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Controller
            control={control}
            name="cpf"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="CPF"
                icon="card-account-details-outline"
                placeholder="000.000.000-00"
                keyboardType="numeric"
                value={value}
                onBlur={onBlur}
                onChangeText={(text) => onChange(formatCpf(text))}
                error={errors.cpf?.message}
                maxLength={14}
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
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  scroll:  { flexGrow: 1, paddingHorizontal: spacing.lg },

  brand: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  emblem: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderWidth: 3,
    borderColor: 'rgba(200,16,46,0.35)',
  },
  emblemText: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text.primary,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: colors.text.secondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: spacing.xs,
    textAlign: 'center',
  },

  form:      { gap: spacing.md },
  btnSubmit: { marginTop: spacing.sm },
  forgotLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  forgotText: {
    color: colors.text.secondary,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  registerBlock: {
    marginTop: spacing.md,
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  registerTitle: {
    color: colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  registerActions: {
    gap: spacing.sm,
  },
});
