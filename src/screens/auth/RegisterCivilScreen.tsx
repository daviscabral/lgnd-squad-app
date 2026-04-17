import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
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
const DOCUMENT_TYPES = ['RG', 'CNH', 'Passaporte', 'Outro'] as const;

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

function formatPhone(value: string) {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  return value;
}

function formatPlate(value: string) {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (clean.length <= 3) return clean;
  const maybeMercosul = /^[A-Z]{3}[0-9][A-Z0-9]{0,3}$/.test(clean);
  if (maybeMercosul) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

function isValidCpf(value: string) {
  const cpf = cleanDigits(value);
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(cpf[i]) * (10 - i);
  }
  let digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(cpf[i]) * (11 - i);
  }
  digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;

  return digit === Number(cpf[10]);
}

function isValidPlate(value: string) {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(clean) || /^[A-Z]{3}[0-9]{4}$/.test(clean);
}

function buildSchema(tipoCivil: 'legendario' | 'nao_legendario') {
  return z.object({
    nome: z.string().min(3, 'Nome obrigatório'),
    cpf: z.string().refine(isValidCpf, 'CPF inválido'),
    documento_tipo: z.enum(DOCUMENT_TYPES, { message: 'Tipo de documento obrigatório' }),
    documento_numero: z.string().min(1, 'Documento obrigatório'),
    telefone: z.string().min(14, 'Telefone obrigatório'),
    email: z.string().email('E-mail inválido').optional().or(z.literal('')),
    profissao: z.string().optional(),
    nome_emergencia: z.string().min(3, 'Contato de emergência obrigatório'),
    telefone_emergencia: z.string().min(14, 'Telefone de emergência obrigatório'),
    parentesco_emergencia: z.string().min(2, 'Parentesco obrigatório'),
    senha: z.string().optional().or(z.literal('')),
    numero_legendario: z.string().optional(),
    tempo_permanencia: z.string().optional(),
    placa: z.string().optional(),
    observacoes: z.string().optional(),
    aceite_termo: z.boolean(),
    aceite_lgpd: z.boolean(),
  }).superRefine((data, ctx) => {
    if (!data.aceite_termo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['aceite_termo'],
        message: 'Aceite o termo para continuar.',
      });
    }

    if (!data.aceite_lgpd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['aceite_lgpd'],
        message: 'Aceite a LGPD para continuar.',
      });
    }

    if (tipoCivil === 'legendario' && !(data.numero_legendario ?? '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['numero_legendario'],
        message: 'Número legendário obrigatório.',
      });
    }

    if (tipoCivil === 'legendario' && !(data.senha ?? '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['senha'],
        message: 'Senha obrigatória.',
      });
    }

    if ((data.senha ?? '').trim() !== '' && (data.senha ?? '').trim().length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['senha'],
        message: 'Senha mínima de 6 caracteres.',
      });
    }

    if ((data.placa ?? '').trim() !== '' && !isValidPlate(data.placa ?? '')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['placa'],
        message: 'Placa inválida.',
      });
    }
  });
}

type LegendarioForm = z.infer<ReturnType<typeof buildSchema>>;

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
  const [withVehicle, setWithVehicle] = useState(false);
  const tipoCivil = route.params.tipoCivil;
  const schema = useMemo(() => buildSchema(tipoCivil), [tipoCivil]);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LegendarioForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      aceite_lgpd: false,
      aceite_termo: false,
      documento_tipo: 'RG',
      documento_numero: '',
      email: '',
      profissao: '',
      numero_legendario: '',
      tempo_permanencia: '',
      placa: '',
      observacoes: '',
      senha: '',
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
    ? 'Crie seu acesso ao app e vincule-se a um evento ativo.'
    : 'Cadastre-se no app como civil de apoio e entre direto no evento.';

  const onSubmit = async (data: LegendarioForm) => {
    setSubmitError(null);

    if (!selectedEvent) {
      setSubmitError('Selecione um evento para continuar.');
      return;
    }

    try {
      const senha = data.senha?.trim() ?? '';

      await authService.registerCivil({
        evento_id: selectedEvent.id,
        tipo_civil: tipoCivil,
        nome: data.nome,
        cpf: cleanDigits(data.cpf),
        documento_tipo: data.documento_tipo,
        documento_numero: data.documento_numero.trim(),
        telefone: cleanDigits(data.telefone),
        email: data.email?.trim() || undefined,
        profissao: data.profissao?.trim() || undefined,
        nome_emergencia: data.nome_emergencia,
        telefone_emergencia: cleanDigits(data.telefone_emergencia),
        parentesco_emergencia: data.parentesco_emergencia,
        senha: senha || undefined,
        numero_legendario: tipoCivil === 'legendario' ? data.numero_legendario?.trim() || undefined : undefined,
        tempo_permanencia: tipoCivil === 'nao_legendario' ? data.tempo_permanencia?.trim() || undefined : undefined,
        veiculo: tipoCivil === 'nao_legendario' ? (withVehicle ? 'sim' : 'nao') : undefined,
        placa: tipoCivil === 'nao_legendario' && withVehicle ? data.placa?.trim() || undefined : undefined,
        observacoes: data.observacoes?.trim() || undefined,
        aceite_termo: data.aceite_termo,
        aceite_lgpd: data.aceite_lgpd,
      });

      if (!senha) {
        Alert.alert(
          'Cadastro enviado',
          'Cadastro concluído com sucesso. Como nenhuma senha foi definida, não é possível entrar no app agora.',
          [{ text: 'OK', onPress: () => navigation.navigate('Login') }],
        );
        return;
      }

      const auth = await authService.login({
        cpf: cleanDigits(data.cpf),
        senha,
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
          ) : (
            <>
              {eventos.length > 1 ? (
                <EventSelector
                  events={eventos}
                  selectedEventId={selectedEvent?.id ?? null}
                  onSelect={setSelectedEvent}
                  title="Evento para cadastro"
                />
              ) : selectedEvent ? (
                <EventPreview event={selectedEvent} />
              ) : null}
            </>
          )}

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

          {tipoCivil === 'legendario' && (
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
          )}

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
            name="documento_tipo"
            render={({ field: { onChange, value } }) => (
              <View style={styles.choiceGroup}>
                <Text style={styles.choiceLabel}>Tipo de documento</Text>
                <View style={styles.choiceRow}>
                  {DOCUMENT_TYPES.map((type) => {
                    const active = value === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => onChange(type)}
                        style={[styles.choiceChip, active && styles.choiceChipActive]}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>{type}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {!!errors.documento_tipo?.message && <Text style={styles.choiceError}>{errors.documento_tipo.message}</Text>}
              </View>
            )}
          />

          <Controller
            control={control}
            name="documento_numero"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Número do documento"
                icon="card-text-outline"
                placeholder="Informe o documento"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.documento_numero?.message}
                autoCapitalize="characters"
              />
            )}
          />

          <Controller
            control={control}
            name="telefone"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Telefone"
                icon="phone-outline"
                placeholder="(00) 00000-0000"
                keyboardType="phone-pad"
                value={value}
                onBlur={onBlur}
                onChangeText={(text) => onChange(formatPhone(text))}
                error={errors.telefone?.message}
                maxLength={15}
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

          <Controller
            control={control}
            name="profissao"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Profissão"
                icon="briefcase-outline"
                placeholder="Sua profissão"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.profissao?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="nome_emergencia"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Contato de emergência"
                icon="account-heart-outline"
                placeholder="Nome do contato"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.nome_emergencia?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="telefone_emergencia"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Telefone de emergência"
                icon="phone-alert-outline"
                placeholder="(00) 00000-0000"
                keyboardType="phone-pad"
                value={value}
                onBlur={onBlur}
                onChangeText={(text) => onChange(formatPhone(text))}
                error={errors.telefone_emergencia?.message}
                maxLength={15}
              />
            )}
          />

          <Controller
            control={control}
            name="parentesco_emergencia"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label="Parentesco"
                icon="account-group-outline"
                placeholder="Ex.: esposa, mãe, irmão"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.parentesco_emergencia?.message}
              />
            )}
          />

          {tipoCivil === 'nao_legendario' && (
            <>
              <Controller
                control={control}
                name="tempo_permanencia"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label="Tempo de permanência"
                    icon="clock-outline"
                    placeholder="Ex.: 2 dias / integral"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.tempo_permanencia?.message}
                  />
                )}
              />

              <View style={styles.switchCard}>
                <View style={styles.switchCopy}>
                  <Text style={styles.switchTitle}>Estou com veículo</Text>
                  <Text style={styles.switchText}>Ajuda a operação a organizar apoio e deslocamento.</Text>
                </View>
                <Switch
                  value={withVehicle}
                  onValueChange={setWithVehicle}
                  thumbColor={withVehicle ? colors.brand.primary : '#f4f3f4'}
                  trackColor={{ false: colors.border, true: 'rgba(200,16,46,0.35)' }}
                />
              </View>

              {withVehicle && (
                <Controller
                  control={control}
                  name="placa"
                  render={({ field: { onChange, value, onBlur } }) => (
                    <Input
                      label="Placa"
                      icon="car-outline"
                      placeholder="ABC-1234 ou ABC1D23"
                      autoCapitalize="characters"
                      value={value}
                      onBlur={onBlur}
                      onChangeText={(text) => onChange(formatPlate(text))}
                      error={errors.placa?.message}
                      maxLength={8}
                    />
                  )}
                />
              )}

              <Controller
                control={control}
                name="observacoes"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label="Observações"
                    icon="text-box-outline"
                    placeholder="Informações relevantes para a operação"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.observacoes?.message}
                    multiline
                    numberOfLines={4}
                    style={styles.multilineInput}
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
                label={tipoCivil === 'legendario' ? 'Senha' : 'Senha (opcional)'}
                icon="lock-outline"
                placeholder={tipoCivil === 'legendario' ? 'Mínimo 6 caracteres' : 'Defina uma senha para acessar o app'}
                secure
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.senha?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="aceite_termo"
            render={({ field: { value, onChange } }) => (
              <TouchableOpacity style={styles.checkboxRow} onPress={() => onChange(!value)} activeOpacity={0.8}>
                <View style={[styles.checkbox, value && styles.checkboxActive]} />
                <View style={styles.checkboxCopy}>
                  <Text style={styles.checkboxTitle}>Aceito o termo de participação</Text>
                  {!!errors.aceite_termo?.message && <Text style={styles.checkboxError}>{errors.aceite_termo.message}</Text>}
                </View>
              </TouchableOpacity>
            )}
          />

          <Controller
            control={control}
            name="aceite_lgpd"
            render={({ field: { value, onChange } }) => (
              <TouchableOpacity style={styles.checkboxRow} onPress={() => onChange(!value)} activeOpacity={0.8}>
                <View style={[styles.checkbox, value && styles.checkboxActive]} />
                <View style={styles.checkboxCopy}>
                  <Text style={styles.checkboxTitle}>Aceito o tratamento de dados (LGPD)</Text>
                  {!!errors.aceite_lgpd?.message && <Text style={styles.checkboxError}>{errors.aceite_lgpd.message}</Text>}
                </View>
              </TouchableOpacity>
            )}
          />

          {submitError && (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>{submitError}</Text>
            </View>
          )}

          <Button
            label={tipoCivil === 'legendario' ? 'CRIAR ACESSO E ENTRAR' : 'ENVIAR CADASTRO'}
            onPress={handleSubmit(onSubmit, onInvalid)}
            loading={isSubmitting}
            disabled={eventosQuery.isLoading || eventos.length === 0}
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
  backLink: { alignSelf: 'flex-start', marginBottom: spacing.lg },
  backText: { color: colors.text.secondary, textDecorationLine: 'underline' },
  hero: { gap: spacing.sm, marginBottom: spacing.xl },
  title: { color: colors.text.primary, fontSize: 28, fontWeight: '700' },
  subtitle: { color: colors.text.secondary, fontSize: 14, lineHeight: 20 },
  form: { gap: spacing.md },
  choiceGroup: { gap: spacing.xs },
  choiceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  choiceChip: {
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  choiceChipText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceChipTextActive: {
    color: colors.text.primary,
  },
  choiceError: {
    fontSize: 12,
    color: colors.status.critical,
    marginTop: 2,
  },
  loaderCard: {
    minHeight: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  loaderText: { color: colors.text.secondary, fontSize: 14 },
  errorCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.status.critical,
    backgroundColor: 'rgba(255,68,68,0.08)',
    padding: spacing.md,
  },
  errorCardText: { color: colors.text.primary, fontSize: 14, lineHeight: 20 },
  eventPreview: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    padding: spacing.md,
    gap: 4,
  },
  eventPreviewLabel: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  eventPreviewName: { color: colors.text.primary, fontSize: 16, fontWeight: '600' },
  eventPreviewMeta: { color: colors.text.secondary, fontSize: 13 },
  switchCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchCopy: { flex: 1, gap: 4 },
  switchTitle: { color: colors.text.primary, fontSize: 15, fontWeight: '600' },
  switchText: { color: colors.text.secondary, fontSize: 13, lineHeight: 18 },
  multilineInput: { minHeight: 92, textAlignVertical: 'top' as const },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  checkboxCopy: { flex: 1, gap: 2 },
  checkboxTitle: { color: colors.text.primary, fontSize: 14, lineHeight: 20 },
  checkboxError: { color: colors.status.critical, fontSize: 12 },
});
