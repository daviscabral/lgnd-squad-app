import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';

import { AuthStackParamList } from '@/navigation/AuthNavigator';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';
import { Button } from '@/components/ui/Button';
import { EventSelector } from '@/components/ui/EventSelector';
import { Input } from '@/components/ui/Input';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

type Props = NativeStackScreenProps<
  {
    RegisterLegendario: { tipoCivil: 'legendario' };
    RegisterNaoLegendario: { tipoCivil: 'nao_legendario' };
  },
  'RegisterLegendario' | 'RegisterNaoLegendario'
>;

type Nav = NativeStackNavigationProp<AuthStackParamList>;

function cleanDigits(value: string) {
  return value.replace(/\D/g, '');
}

function formatCpf(value: string) {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function isValidCpf(value: string) {
  const cpf = cleanDigits(value);
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(cpf[i]) * (10 - i);
  let digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(cpf[i]) * (11 - i);
  digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;

  return digit === Number(cpf[10]);
}

function buildSchema(tipoCivil: 'legendario' | 'nao_legendario') {
  return z.object({
    nome: z.string().min(3, 'Nome obrigatório'),
    email: z.string().email('E-mail inválido'),
    senha: z.string().min(6, 'Senha mínima de 6 caracteres'),
    cpf: z.string().optional(),
    numero_legendario: z.string().optional(),
    numero_squad: z.string().optional(),
  }).superRefine((data, ctx) => {
    if (tipoCivil === 'legendario') {
      if (!isValidCpf(data.cpf ?? '')) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cpf'], message: 'CPF inválido' });
      }
      if (!(data.numero_legendario ?? '').trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_legendario'], message: 'Número legendário obrigatório.' });
      }
      if (!(data.numero_squad ?? '').trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_squad'], message: 'Número de squad obrigatório.' });
      }
    }
  });
}

type FormData = z.infer<ReturnType<typeof buildSchema>>;

function EventPreview({ event }: { event: Evento }) {
  return (
    <View style={styles.eventPreview}>
      <Text style={styles.eventPreviewLabel}>Evento</Text>
      <Text style={styles.eventPreviewName}>{event.nome}</Text>
      <Text style={styles.eventPreviewMeta}>
        {event.fase === 'em_andamento' ? 'Em andamento' : event.fase === 'encerrado' ? 'Encerrado' : 'Pré-evento'}
      </Text>
    </View>
  );
}

export function RegisterCivilScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Evento | null>(null);
  const tipoCivil = route.params.tipoCivil;
  const schema = useMemo(() => buildSchema(tipoCivil), [tipoCivil]);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: '',
      email: '',
      senha: '',
      cpf: '',
      numero_legendario: '',
      numero_squad: '',
    },
  });

  const eventosQuery = useQuery({
    queryKey: ['auth-public-eventos'],
    queryFn: () => authService.listPublicEventos(),
  });

  const eventos = eventosQuery.data ?? [];
  React.useEffect(() => {
    if (!selectedEvent && eventos.length > 0) {
      setSelectedEvent(eventos[0]);
    }
  }, [eventos, selectedEvent]);

  const title = tipoCivil === 'legendario' ? 'Cadastro Civil Legendário' : 'Cadastro Civil Não Legendário';
  const subtitle = tipoCivil === 'legendario'
    ? 'Acesso simplificado para o FIRE: autenticação, número legendário e número de squad.'
    : 'Cadastro mínimo no app com nome, e-mail e senha.';

  const onSubmit = async (data: FormData) => {
    setSubmitError(null);

    if (!selectedEvent) {
      setSubmitError('Selecione um evento para continuar.');
      return;
    }

    try {
      await authService.registerCivil({
        evento_id: selectedEvent.id,
        tipo_civil: tipoCivil,
        nome: data.nome.trim(),
        email: data.email.trim(),
        senha: data.senha.trim(),
        cpf: tipoCivil === 'legendario' ? cleanDigits(data.cpf ?? '') : undefined,
        numero_legendario: tipoCivil === 'legendario' ? data.numero_legendario?.trim() || undefined : undefined,
        numero_squad: tipoCivil === 'legendario' ? data.numero_squad?.trim() || undefined : undefined,
      });

      const loginIdentifier = tipoCivil === 'legendario'
        ? cleanDigits(data.cpf ?? '')
        : data.email.trim().toLowerCase();

      const auth = await authService.login({
        login: loginIdentifier,
        senha: data.senha.trim(),
        device_label: Platform.OS === 'ios' ? 'iPhone App' : 'Android App',
      });

      await login(auth.user, auth.access_token, auth.refresh_token);
    } catch (err: any) {
      const message: string =
        err?.response?.data?.error?.message ??
        err?.response?.data?.message ??
        'Não foi possível concluir o cadastro agora.';

      setSubmitError(message);
      setError('senha', { message });
    }
  };

  const onInvalid = () => {
    setSubmitError('Revise os campos obrigatórios destacados para concluir o cadastro.');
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
        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.backLink}>
          <Text style={styles.backText}>Voltar para o login</Text>
        </TouchableOpacity>

        <View style={styles.hero}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        <View style={styles.form}>
          {eventosQuery.isLoading ? (
            <View style={styles.loaderCard}>
              <ActivityIndicator size="small" color={colors.brand.primary} />
              <Text style={styles.loaderText}>Carregando eventos ativos...</Text>
            </View>
          ) : eventos.length === 0 ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>Nenhum evento ativo disponível para cadastro.</Text>
            </View>
          ) : eventos.length > 1 ? (
            <EventSelector
              events={eventos}
              selectedEventId={selectedEvent?.id ?? null}
              onSelect={setSelectedEvent}
              title="Evento para cadastro"
            />
          ) : selectedEvent ? (
            <EventPreview event={selectedEvent} />
          ) : null}

          <Controller
            control={control}
            name="nome"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Nome completo"
                icon="account-outline"
                placeholder="Seu nome"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.nome?.message}
                autoCapitalize="words"
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="E-mail"
                icon="email-outline"
                placeholder="voce@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.email?.message}
              />
            )}
          />

          {tipoCivil === 'legendario' && (
            <>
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
                  />
                )}
              />

              <Controller
                control={control}
                name="numero_legendario"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label="Número legendário"
                    icon="badge-account-outline"
                    placeholder="LG-123"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.numero_legendario?.message}
                    autoCapitalize="characters"
                  />
                )}
              />

              <Controller
                control={control}
                name="numero_squad"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label="Número de squad"
                    icon="account-group-outline"
                    placeholder="SQ-01"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.numero_squad?.message}
                    autoCapitalize="characters"
                  />
                )}
              />
            </>
          )}

          <Controller
            control={control}
            name="senha"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Senha"
                icon="lock-outline"
                placeholder="Mínimo 6 caracteres"
                secure
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.senha?.message}
              />
            )}
          />

          {!!submitError && (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>{submitError}</Text>
            </View>
          )}

          <Button
            label="CRIAR CONTA"
            onPress={handleSubmit(onSubmit, onInvalid)}
            loading={isSubmitting}
            fullWidth
            size="lg"
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  backLink: { marginBottom: spacing.lg },
  backText: { color: colors.text.secondary, fontSize: 14 },
  hero: { gap: spacing.xs, marginBottom: spacing.lg },
  title: { fontSize: 28, fontWeight: '700', color: colors.text.primary },
  subtitle: { fontSize: 14, lineHeight: 20, color: colors.text.secondary },
  form: { gap: spacing.md },
  loaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  loaderText: { color: colors.text.secondary, fontSize: 14 },
  eventPreview: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  eventPreviewLabel: {
    color: colors.text.secondary,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  eventPreviewName: { color: colors.text.primary, fontSize: 17, fontWeight: '700' },
  eventPreviewMeta: { color: colors.brand.primary, fontSize: 13, fontWeight: '600' },
  errorCard: {
    backgroundColor: 'rgba(180,30,30,0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(180,30,30,0.18)',
    padding: spacing.md,
  },
  errorCardText: { color: colors.text.primary, fontSize: 14, lineHeight: 20 },
});
