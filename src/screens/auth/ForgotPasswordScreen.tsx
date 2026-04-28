import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { authService } from '@/services/auth.service';

function makeSchemas(t: (k: string) => string) {
  const step1 = z.object({
    login: z.string().min(3, t('forgot.validation.cpf_email')),
  });
  const step2 = z.object({
    codigo: z.string().length(6, t('forgot.validation.code_digits')),
    nova_senha: z.string().min(6, t('forgot.validation.min_6_chars')),
    confirmar: z.string().min(6),
  }).refine((d) => d.nova_senha === d.confirmar, {
    message: t('forgot.validation.passwords_mismatch'),
    path: ['confirmar'],
  });
  return { step1, step2 };
}

type Step1 = z.infer<ReturnType<typeof makeSchemas>['step1']>;
type Step2 = z.infer<ReturnType<typeof makeSchemas>['step2']>;

function formatLogin(value: string) {
  if (value.includes('@')) {
    return value.trim().toLowerCase();
  }

  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function normalizeLogin(value: string) {
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/\D/g, '');
}

export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [step, setStep] = useState<1 | 2>(1);
  const [login, setLogin] = useState('');
  const [done, setDone] = useState(false);

  const { step1: step1Schema, step2: step2Schema } = makeSchemas(t);
  const form1 = useForm<Step1>({ resolver: zodResolver(step1Schema) });
  const form2 = useForm<Step2>({ resolver: zodResolver(step2Schema) });

  const onStep1 = async ({ login: rawLogin }: Step1) => {
    const normalized = normalizeLogin(rawLogin);
    try {
      await authService.forgot({ login: normalized });
    } catch {
      // evita enumeração
    } finally {
      setLogin(normalized);
      setStep(2);
    }
  };

  const onStep2 = async ({ codigo, nova_senha }: Step2) => {
    try {
      await authService.reset({ login, codigo, nova_senha });
      setDone(true);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message ?? t('forgot.error.invalid_code');
      form2.setError('codigo', { message: msg });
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
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>{t('common.back')}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{t('forgot.title')}</Text>

        {done ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{t('forgot.success')}</Text>
            <Button
              label={t('forgot.go_to_login')}
              onPress={() => navigation.goBack()}
              fullWidth
              style={{ marginTop: spacing.lg }}
            />
          </View>
        ) : step === 1 ? (
          <View style={styles.form}>
            <Text style={styles.hint}>{t('forgot.hint1')}</Text>
            <Controller
              control={form1.control}
              name="login"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label={t('login.cpf_email_label')}
                  icon="account-outline"
                  placeholder={t('login.cpf_email_placeholder')}
                  keyboardType="email-address"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={(text) => onChange(formatLogin(text))}
                  error={form1.formState.errors.login?.message}
                  autoCapitalize="none"
                />
              )}
            />
            <Button
              label={t('forgot.submit1')}
              onPress={form1.handleSubmit(onStep1)}
              loading={form1.formState.isSubmitting}
              fullWidth
              size="lg"
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.hint}>{t('forgot.hint2')}</Text>
            <Controller
              control={form2.control}
              name="codigo"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label={t('forgot.code_label')}
                  icon="numeric"
                  placeholder="000000"
                  keyboardType="numeric"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={form2.formState.errors.codigo?.message}
                  maxLength={6}
                />
              )}
            />
            <Controller
              control={form2.control}
              name="nova_senha"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label={t('forgot.new_password_label')}
                  icon="lock-outline"
                  placeholder={t('forgot.new_password_placeholder')}
                  secure
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={form2.formState.errors.nova_senha?.message}
                />
              )}
            />
            <Controller
              control={form2.control}
              name="confirmar"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label={t('forgot.confirm_password_label')}
                  icon="lock-check-outline"
                  placeholder={t('forgot.confirm_password_placeholder')}
                  secure
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={form2.formState.errors.confirmar?.message}
                />
              )}
            />
            <Button
              label={t('forgot.submit2')}
              onPress={form2.handleSubmit(onStep2)}
              loading={form2.formState.isSubmitting}
              fullWidth
              size="lg"
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  back: { paddingVertical: spacing.sm, marginBottom: spacing.md },
  backText: { color: colors.text.secondary, fontSize: 14 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text.primary, marginBottom: spacing.lg },
  hint: { color: colors.text.secondary, fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  form: { gap: spacing.md },
  successBox: { alignItems: 'center', marginTop: spacing.xxl },
  successText: { color: colors.status.active, fontSize: 18, fontWeight: '700', textAlign: 'center' },
});
