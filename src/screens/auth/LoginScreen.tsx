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

import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { AuthStackParamList } from '@/navigation/AuthNavigator';
import { useMissoes } from '@/hooks/useProntidao';

const squadLogo = require('../../../assets/logo.png');

function makeSchema(t: (k: string) => string) {
  return z.object({
    login: z.string().min(3, t('login.validation.cpf_email_required')),
    senha: z.string().min(1, t('login.validation.password_required')),
  });
}

type FormData = z.infer<ReturnType<typeof makeSchema>>;

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

function formatLogin(value: string) {
  const trimmed = value.trimStart();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 0) {
    return trimmed;
  }

  if (/^[\d.\-]+$/.test(trimmed) && digits.length <= 11) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }

  return trimmed;
}

function normalizeLogin(value: string) {
  const trimmed = value.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  return /^[\d.\-]+$/.test(trimmed) ? trimmed.replace(/\D/g, '') : trimmed;
}

export function LoginScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);

  // Same source of truth as the public missions listing (GET /public/prontidao/missoes),
  // so the login CTA and the listing never disagree about mission availability.
  const { data: missoes } = useMissoes();
  const hasMissoesAtivas = (missoes?.length ?? 0) > 0;

  const schema = makeSchema(t);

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
        err?.response?.data?.error?.message ?? t('login.error.generic');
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
                label={t('login.cpf_email_label')}
                icon="account-outline"
                placeholder={t('login.cpf_email_placeholder')}
                keyboardType="default"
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
                label={t('login.password_label')}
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
            label={t('login.submit')}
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
            <Text style={styles.forgotText}>{t('login.forgot')}</Text>
          </TouchableOpacity>

          <View style={styles.registerBlock}>
            <Text style={styles.registerTitle}>{t('login.first_access')}</Text>
            <View style={styles.registerActions}>
              <Button
                label={t('login.legendary_civil')}
                variant="secondary"
                onPress={() => navigation.navigate('RegisterLegendario', { tipoCivil: 'legendario' })}
                fullWidth
              />
              <Button
                label={t('login.non_legendary_civil')}
                variant="ghost"
                onPress={() => navigation.navigate('RegisterNaoLegendario', { tipoCivil: 'nao_legendario' })}
                fullWidth
              />
            </View>
          </View>

          {hasMissoesAtivas && (
            <TouchableOpacity
              style={styles.prontidaoCta}
              onPress={() => navigation.navigate('ProntidaoFlow' as any)}
              activeOpacity={0.75}
            >
              <Text style={styles.prontidaoLabel}>{t('prontidao.login_cta.label')}</Text>
              <Text style={styles.prontidaoSubtitle}>{t('prontidao.login_cta.subtitle')}</Text>
            </TouchableOpacity>
          )}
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
  prontidaoCta: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.brand.accent,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    gap: spacing.xs,
  },
  prontidaoLabel: {
    color: colors.brand.accent,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  prontidaoSubtitle: {
    color: colors.text.secondary,
    fontSize: 13,
    textAlign: 'center',
  },
});
