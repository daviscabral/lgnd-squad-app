import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { AuthStackParamList } from '@/navigation/AuthNavigator';
import { API_URL } from '@/config/api';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';
import { useProntidaoIntentStore } from '@/store/prontidao-intent.store';
import { Button } from '@/components/ui/Button';
import { EventSelector } from '@/components/ui/EventSelector';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { Input } from '@/components/ui/Input';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { SearchSelectModal } from '@/components/ui/SearchSelectModal';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { COUNTRY_OPTIONS } from '@/utils/countries';
import { FOREIGN_DOCUMENT_TYPE_OPTIONS } from '@/utils/documentTypes';

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterCivil'>;

type Nav = NativeStackNavigationProp<AuthStackParamList>;
type LegendarioDocumentMode = 'cpf' | 'other_document';
type TipoCivil = 'legendario' | 'nao_legendario';

function cleanDigits(value: string) {
  return value.replace(/\D/g, '');
}

function normalizeNumericField(value: string) {
  return cleanDigits(value);
}

const PRIVACY_POLICY_URL = `${API_URL.replace(/\/api\/v1\/?$/, '')}/?r=politica_privacidade`;

function openPrivacyPolicy(): void {
  void Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
}

function formatCpf(value: string) {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function isBrazilCountry(value: string) {
  const pais = value.trim().toLowerCase();
  return pais === '' || ['brasil', 'br', 'brazil'].includes(pais);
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

function buildSchema(tipoCivil: TipoCivil, documentMode: LegendarioDocumentMode) {
  return z.object({
    nome: z.string().min(3, 'register_civil.error_name_required'),
    email: z.string().email('register_civil.error_email_invalid'),
    senha: z.string().min(6, 'register_civil.error_password_min'),
    cpf: z.string().optional(),
    documento_tipo: z.string().optional(),
    documento_numero: z.string().optional(),
    pais: z.string().optional(),
    numero_legendario: z.string().optional(),
    numero_squad: z.string().optional(),
    aceite_termo: z.boolean(),
    aceite_lgpd: z.boolean(),
  }).superRefine((data, ctx) => {
    if (!data.aceite_termo) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['aceite_termo'], message: 'register_civil.error_term_required' });
    }
    if (!data.aceite_lgpd) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['aceite_lgpd'], message: 'register_civil.error_lgpd_required' });
    }
    if (tipoCivil === 'legendario') {
      if (documentMode === 'cpf') {
        if (!isValidCpf(data.cpf ?? '')) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cpf'], message: 'register_civil.error_cpf_invalid' });
        }
      } else {
        if (!(data.documento_tipo ?? '').trim()) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['documento_tipo'], message: 'register_civil.error_document_type_required' });
        }
        if (!(data.documento_numero ?? '').trim()) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['documento_numero'], message: 'register_civil.error_document_number_required' });
        }
        if (isBrazilCountry(data.pais ?? '')) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['pais'], message: 'register_civil.error_country_required' });
        }
      }
      if (!(data.numero_legendario ?? '').trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_legendario'], message: 'register_civil.error_legendary_number_required' });
      }
      if (
        (data.numero_legendario ?? '').trim() !== ''
        && (data.numero_squad ?? '').trim() !== ''
        && (data.numero_legendario ?? '').trim() === (data.numero_squad ?? '').trim()
      ) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_squad'], message: 'register_civil.error_squad_number_must_differ' });
      }
    }
  });
}

type FormData = z.infer<ReturnType<typeof buildSchema>>;

// Maps the "field" the API points to on VALIDATION_ERROR/CONFLICT responses to
// the matching react-hook-form field, so the error lands on the right input
// instead of always being attached to "senha".
const API_FIELD_TO_FORM_FIELD: Partial<Record<string, keyof FormData>> = {
  nome: 'nome',
  email: 'email',
  senha: 'senha',
  cpf: 'cpf',
  documento_tipo: 'documento_tipo',
  documento_numero: 'documento_numero',
  pais: 'pais',
  numero_legendario: 'numero_legendario',
  numero_squad: 'numero_squad',
  aceite_termo: 'aceite_termo',
  aceite_lgpd: 'aceite_lgpd',
};

function EventPreview({ event }: { event: Evento }) {
  const { t } = useTranslation();
  return (
    <View style={styles.eventPreview}>
      <Text style={styles.eventPreviewLabel}>{t('register_civil.event')}</Text>
      <Text style={styles.eventPreviewName}>{event.nome}</Text>
      <Text style={styles.eventPreviewMeta}>
        {event.fase === 'em_andamento' ? t('register_civil.phase_ongoing') : event.fase === 'encerrado' ? t('register_civil.phase_closed') : t('register_civil.phase_pre')}
      </Text>
    </View>
  );
}

export function RegisterCivilScreen(_props: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const pendingAuthIntent = useProntidaoIntentStore((state) => state.pendingAuthIntent);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Evento | null>(null);
  const [tipoCivil, setTipoCivil] = useState<TipoCivil>('legendario');
  const [legendarioDocumentMode, setLegendarioDocumentMode] = useState<LegendarioDocumentMode>('cpf');
  const schema = useMemo(() => buildSchema(tipoCivil, legendarioDocumentMode), [tipoCivil, legendarioDocumentMode]);
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: '',
      email: '',
      senha: '',
      cpf: '',
      documento_tipo: '',
      documento_numero: '',
      pais: '',
      numero_legendario: '',
      numero_squad: '',
      aceite_termo: false,
      aceite_lgpd: false,
    },
  });

  const eventosQuery = useQuery({
    queryKey: ['auth-public-eventos'],
    queryFn: () => authService.listPublicEventos(),
  });
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: async () => {
      await eventosQuery.refetch();
    },
  });

  const eventos = eventosQuery.data ?? [];
  React.useEffect(() => {
    if (eventos.length === 0 || selectedEvent) {
      return;
    }

    const pendingEvent = pendingAuthIntent
      ? eventos.find((evento) => evento.id === pendingAuthIntent.eventoId)
      : null;

    if (pendingEvent) {
      setSelectedEvent(pendingEvent);
      return;
    }

    setSelectedEvent(eventos[0]);
  }, [eventos, pendingAuthIntent, selectedEvent]);

  const title = tipoCivil === 'legendario' ? t('register_civil.title_legendario') : t('register_civil.title_nao_legendario');

  const handleSelectDocumentType = (onChange: (value: string) => void) => {
    Alert.alert(
      t('register_civil.document_type'),
      undefined,
      [
        ...FOREIGN_DOCUMENT_TYPE_OPTIONS.map((option) => ({
          text: t(option.labelKey),
          onPress: () => onChange(option.value),
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );
  };

  const onSubmit = async (data: FormData) => {
    setSubmitError(null);

    if (!selectedEvent) {
      setSubmitError(t('register_civil.select_event_error'));
      return;
    }

    try {
      await authService.registerCivil({
        evento_id: selectedEvent.id,
        tipo_civil: tipoCivil,
        nome: data.nome.trim(),
        email: data.email.trim(),
        senha: data.senha.trim(),
        cpf: tipoCivil === 'legendario' && legendarioDocumentMode === 'cpf'
          ? cleanDigits(data.cpf ?? '')
          : undefined,
        documento_tipo: tipoCivil === 'legendario' && legendarioDocumentMode === 'other_document'
          ? data.documento_tipo?.trim() || undefined
          : undefined,
        documento_numero: tipoCivil === 'legendario' && legendarioDocumentMode === 'other_document'
          ? data.documento_numero?.trim() || undefined
          : undefined,
        pais: tipoCivil === 'legendario' && legendarioDocumentMode === 'other_document'
          ? data.pais?.trim() || undefined
          : undefined,
        numero_legendario: tipoCivil === 'legendario' ? data.numero_legendario?.trim() || undefined : undefined,
        numero_squad: tipoCivil === 'legendario' ? data.numero_squad?.trim() || undefined : undefined,
        aceite_termo: data.aceite_termo,
        aceite_lgpd: data.aceite_lgpd,
      });

      const loginIdentifier = tipoCivil === 'legendario' && legendarioDocumentMode === 'cpf'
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
        t('register_civil.submit_error');
      const apiField: string | undefined = err?.response?.data?.field;
      const formField = (apiField && apiField in API_FIELD_TO_FORM_FIELD
        ? API_FIELD_TO_FORM_FIELD[apiField as keyof typeof API_FIELD_TO_FORM_FIELD]
        : undefined) ?? 'senha';

      setSubmitError(message);
      setError(formField, { message });
    }
  };

  const onInvalid = () => {
    setSubmitError(t('register_civil.invalid_form'));
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <FloatingOperationalHeader
        leftAction="back"
        onLeftPress={() => navigation.navigate('Login')}
        showLogoutButton={false}
      />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.title}>{title}</Text>
        </View>

        <View style={styles.form}>
          {eventosQuery.isLoading ? (
            <View style={styles.loaderCard}>
              <ActivityIndicator size="small" color={colors.brand.primary} />
              <Text style={styles.loaderText}>{t('register_civil.loading_events')}</Text>
            </View>
          ) : eventos.length === 0 ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>{t('register_civil.no_active_events')}</Text>
            </View>
          ) : eventos.length > 1 ? (
            <EventSelector
              events={eventos}
              selectedEventId={selectedEvent?.id ?? null}
              onSelect={setSelectedEvent}
              title={t('register_civil.event_for_registration')}
            />
          ) : selectedEvent ? (
            <EventPreview event={selectedEvent} />
          ) : null}

          <View style={styles.toggleField}>
            <Text style={styles.toggleLabel}>{t('register_civil.classification')}</Text>
            <View style={styles.toggleRow}>
              <Button
                label={t('register_civil.type_legendario')}
                size="sm"
                variant={tipoCivil === 'legendario' ? 'primary' : 'secondary'}
                onPress={() => setTipoCivil('legendario')}
                style={styles.toggleBtn}
              />
              <Button
                label={t('register_civil.type_nao_legendario')}
                size="sm"
                variant={tipoCivil === 'nao_legendario' ? 'primary' : 'secondary'}
                onPress={() => {
                  setTipoCivil('nao_legendario');
                  setValue('cpf', '');
                  setValue('documento_tipo', '');
                  setValue('documento_numero', '');
                  setValue('pais', '');
                  setValue('numero_legendario', '');
                  setValue('numero_squad', '');
                }}
                style={styles.toggleBtn}
              />
            </View>
          </View>

          <Controller
            control={control}
            name="nome"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label={t('register_civil.full_name')}
                icon="account-outline"
                placeholder={t('register_civil.full_name_placeholder')}
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.nome?.message ? t(errors.nome.message) : undefined}
                autoCapitalize="words"
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value, onBlur } }) => (
              <Input
                label={t('register_civil.email')}
                icon="email-outline"
                placeholder={t('register_civil.email_placeholder')}
                keyboardType="email-address"
                autoCapitalize="none"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.email?.message ? t(errors.email.message) : undefined}
              />
            )}
          />

          {tipoCivil === 'legendario' && (
            <>
              <View style={styles.toggleField}>
                <Text style={styles.toggleLabel}>{t('register_civil.main_document')}</Text>
                <View style={styles.toggleRow}>
                  <Button
                    label={t('register_civil.document_mode_cpf')}
                    size="sm"
                    variant={legendarioDocumentMode === 'cpf' ? 'primary' : 'secondary'}
                    onPress={() => {
                      setLegendarioDocumentMode('cpf');
                      setValue('documento_tipo', '');
                      setValue('documento_numero', '');
                      setValue('pais', '');
                    }}
                    style={styles.toggleBtn}
                  />
                  <Button
                    label={t('register_civil.document_mode_foreign')}
                    size="sm"
                    variant={legendarioDocumentMode === 'other_document' ? 'primary' : 'secondary'}
                    onPress={() => {
                      setLegendarioDocumentMode('other_document');
                      setValue('cpf', '');
                    }}
                    style={styles.toggleBtn}
                  />
                </View>
                <Text style={styles.toggleHint}>
                  {t('register_civil.document_hint')}
                </Text>
              </View>

              {legendarioDocumentMode === 'cpf' ? (
                <Controller
                  control={control}
                  name="cpf"
                  render={({ field: { onChange, value, onBlur } }) => (
                    <Input
                      label={t('register_civil.cpf')}
                      icon="card-account-details-outline"
                      placeholder={t('register_civil.cpf_placeholder')}
                      keyboardType="numeric"
                      value={value}
                      onBlur={onBlur}
                      onChangeText={(text) => onChange(formatCpf(text))}
                      error={errors.cpf?.message ? t(errors.cpf.message) : undefined}
                      maxLength={14}
                    />
                  )}
                />
              ) : (
                <>
                  <Controller
                    control={control}
                    name="documento_tipo"
                    render={({ field: { onChange, value } }) => (
                      <TouchableOpacity activeOpacity={0.85} onPress={() => handleSelectDocumentType(onChange)} style={styles.selectField}>
                        <Text style={styles.selectLabel}>{t('register_civil.document_type')}</Text>
                        <Text style={[styles.selectValue, !value && styles.selectPlaceholder]}>
                          {value || t('register_civil.document_type_placeholder')}
                        </Text>
                        {!!errors.documento_tipo?.message && <Text style={styles.selectError}>{t(errors.documento_tipo.message)}</Text>}
                      </TouchableOpacity>
                    )}
                  />

                  <Controller
                    control={control}
                    name="documento_numero"
                    render={({ field: { onChange, value, onBlur } }) => (
                      <Input
                        label={t('register_civil.document_number')}
                        icon="identifier"
                        value={value}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        error={errors.documento_numero?.message ? t(errors.documento_numero.message) : undefined}
                        autoCapitalize="characters"
                      />
                    )}
                  />

                  <Controller
                    control={control}
                    name="pais"
                    render={({ field: { onChange, value } }) => (
                      <>
                        <SearchSelectModal
                          label={t('register_civil.country')}
                          placeholder={t('register_civil.country_placeholder')}
                          value={value ?? ''}
                          options={COUNTRY_OPTIONS}
                          onChange={onChange}
                          searchPlaceholder={t('register_civil.country_placeholder')}
                        />
                        {!!errors.pais?.message && (
                          <Text style={styles.selectError}>{t(errors.pais.message)}</Text>
                        )}
                      </>
                    )}
                  />
                </>
              )}

              <Controller
                control={control}
                name="numero_legendario"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label={t('register_civil.legendary_number')}
                    icon="badge-account-outline"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => onChange(normalizeNumericField(text))}
                    error={errors.numero_legendario?.message ? t(errors.numero_legendario.message) : undefined}
                    keyboardType="number-pad"
                  />
                )}
              />

              <Controller
                control={control}
                name="numero_squad"
                render={({ field: { onChange, value, onBlur } }) => (
                  <Input
                    label={t('register_civil.squad_number')}
                    icon="account-group-outline"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => onChange(normalizeNumericField(text))}
                    error={errors.numero_squad?.message}
                    keyboardType="number-pad"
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
                label={t('register_civil.password')}
                icon="lock-outline"
                placeholder={t('register_civil.password_placeholder')}
                secure
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.senha?.message ? t(errors.senha.message) : undefined}
              />
            )}
          />

          <Controller
            control={control}
            name="aceite_termo"
            render={({ field: { onChange, value } }) => (
              <TouchableOpacity style={styles.consentItem} onPress={() => onChange(!value)} activeOpacity={0.8}>
                <View style={styles.consentCheckbox}>
                  {value && <MaterialCommunityIcons name="check" size={14} color={colors.brand.primary} />}
                </View>
                <Text style={styles.consentText}>{t('register_civil.aceite_termo')}</Text>
              </TouchableOpacity>
            )}
          />
          {!!errors.aceite_termo?.message && (
            <Text style={styles.consentError}>{t(errors.aceite_termo.message)}</Text>
          )}

          <Controller
            control={control}
            name="aceite_lgpd"
            render={({ field: { onChange, value } }) => (
              // O outer não é mais um TouchableOpacity: aninhar um Text com
              // onPress (o link) dentro de outro pressable tem hit-testing
              // inconsistente no Android (toggla o checkbox, abre o link, ou
              // os dois). Só o quadrado do checkbox é tocável para marcar;
              // o link mantém seu próprio onPress sem ancestral pressable.
              <View style={styles.consentItem}>
                <TouchableOpacity
                  style={styles.consentCheckbox}
                  onPress={() => onChange(!value)}
                  activeOpacity={0.8}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {value && <MaterialCommunityIcons name="check" size={14} color={colors.brand.primary} />}
                </TouchableOpacity>
                <Text style={styles.consentText}>
                  {t('register_civil.aceite_lgpd')}{' '}
                  <Text style={styles.consentLink} onPress={openPrivacyPolicy}>
                    {t('register_civil.aceite_lgpd_link')}
                  </Text>
                </Text>
              </View>
            )}
          />
          {!!errors.aceite_lgpd?.message && (
            <Text style={styles.consentError}>{t(errors.aceite_lgpd.message)}</Text>
          )}

          {!!submitError && (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>{submitError}</Text>
            </View>
          )}

          <Button
            label={t('register_civil.submit')}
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
  hero: { gap: spacing.xs, marginBottom: spacing.lg },
  title: { fontSize: 28, fontWeight: '700', color: colors.text.primary },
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
  toggleField: { gap: spacing.sm },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  toggleRow: { flexDirection: 'row', gap: spacing.sm },
  toggleBtn: { flex: 1 },
  toggleHint: { fontSize: 12, color: colors.text.muted, lineHeight: 18 },
  selectField: {
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.surface,
  },
  selectLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  selectValue: {
    fontSize: 16,
    color: colors.text.primary,
  },
  selectPlaceholder: {
    color: colors.text.secondary,
  },
  selectError: {
    fontSize: 12,
    color: colors.brand.primary,
    lineHeight: 16,
  },
  acceptItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  checkboxChecked: {
    backgroundColor: colors.brand.primary,
  },
  acceptText: {
    flex: 1,
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  errorCard: {
    backgroundColor: 'rgba(180,30,30,0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(180,30,30,0.18)',
    padding: spacing.md,
  },
  errorCardText: { color: colors.text.primary, fontSize: 14, lineHeight: 20 },
  consentItem: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  consentCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  consentText: {
    flex: 1,
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  consentLink: {
    color: colors.brand.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  consentError: {
    fontSize: 12,
    color: colors.brand.primary,
    lineHeight: 16,
  },
});
