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

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { authService } from '@/services/auth.service';

// ── Step 1: request code ─────────────────────────────────────────

const step1Schema = z.object({
  cpf: z.string().min(11, 'CPF inválido').max(14),
});

const step2Schema = z.object({
  codigo:     z.string().length(6, 'Código deve ter 6 dígitos'),
  nova_senha: z.string().min(6, 'Mínimo 6 caracteres'),
  confirmar:  z.string().min(6),
}).refine((d) => d.nova_senha === d.confirmar, {
  message: 'As senhas não conferem',
  path: ['confirmar'],
});

type Step1 = z.infer<typeof step1Schema>;
type Step2 = z.infer<typeof step2Schema>;

function cleanCpf(v: string) { return v.replace(/\D/g, ''); }
function formatCpf(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0,3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6)}`;
  return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}`;
}

export function ForgotPasswordScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const [step, setStep]   = useState<1 | 2>(1);
  const [cpf, setCpf]     = useState('');
  const [done, setDone]   = useState(false);

  const form1 = useForm<Step1>({ resolver: zodResolver(step1Schema) });
  const form2 = useForm<Step2>({ resolver: zodResolver(step2Schema) });

  const onStep1 = async ({ cpf: rawCpf }: Step1) => {
    try {
      await authService.forgot({ cpf: cleanCpf(rawCpf) });
      setCpf(cleanCpf(rawCpf));
      setStep(2);
    } catch {
      // Always succeed to avoid enumeration — show step 2 regardless
      setCpf(cleanCpf(rawCpf));
      setStep(2);
    }
  };

  const onStep2 = async ({ codigo, nova_senha }: Step2) => {
    try {
      await authService.reset({ cpf, codigo, nova_senha });
      setDone(true);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message ?? 'Código inválido ou expirado.';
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
        {/* Back */}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Recuperar senha</Text>

        {done ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>Senha atualizada com sucesso!</Text>
            <Button
              label="IR PARA LOGIN"
              onPress={() => navigation.goBack()}
              fullWidth
              style={{ marginTop: spacing.lg }}
            />
          </View>
        ) : step === 1 ? (
          <View style={styles.form}>
            <Text style={styles.hint}>
              Informe seu CPF e enviaremos um código de verificação.
            </Text>
            <Controller
              control={form1.control}
              name="cpf"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label="CPF"
                  icon="card-account-details-outline"
                  placeholder="000.000.000-00"
                  keyboardType="numeric"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={(t) => onChange(formatCpf(t))}
                  error={form1.formState.errors.cpf?.message}
                  maxLength={14}
                />
              )}
            />
            <Button
              label="ENVIAR CÓDIGO"
              onPress={form1.handleSubmit(onStep1)}
              loading={form1.formState.isSubmitting}
              fullWidth
              size="lg"
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.hint}>
              Digite o código recebido e sua nova senha.
            </Text>
            <Controller
              control={form2.control}
              name="codigo"
              render={({ field: { onChange, value, onBlur } }) => (
                <Input
                  label="Código"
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
                  label="Nova senha"
                  icon="lock-outline"
                  placeholder="Mínimo 6 caracteres"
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
                  label="Confirmar senha"
                  icon="lock-check-outline"
                  placeholder="Repita a nova senha"
                  secure
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={form2.formState.errors.confirmar?.message}
                />
              )}
            />
            <Button
              label="REDEFINIR SENHA"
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
  flex:   { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  back:   { paddingVertical: spacing.sm, marginBottom: spacing.md },
  backText: { color: colors.text.secondary, fontSize: 14 },
  title:  { fontSize: 24, fontWeight: '700', color: colors.text.primary, marginBottom: spacing.lg },
  hint:   { color: colors.text.secondary, fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  form:   { gap: spacing.md },
  successBox: { alignItems: 'center', marginTop: spacing.xxl },
  successText: { color: colors.status.active, fontSize: 18, fontWeight: '700', textAlign: 'center' },
});
