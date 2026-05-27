import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Image, Platform, Modal, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { API_URL } from '@/config/api';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  fetchFireDocument,
  reviewFireDocument,
  type FireDocumentReviewStatus,
} from '@/services/hakuna.service';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';
import { useHakunaStore } from '@/store/hakuna.store';
import { canManageFireHealthRisk, useAuthStore } from '@/store/auth.store';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaDocumentoReview'>;

const STATUS_OPTIONS: Array<{ value: Exclude<FireDocumentReviewStatus, 'todos'>; label: string }> = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'valido', label: 'Válido' },
  { value: 'invalido', label: 'Inválido' },
];

const EVENT_RISK_OPTIONS = [
  { value: '', label: 'Automático do prontuário' },
  { value: 'verde', label: 'Sem risco relevante' },
  { value: 'atencao', label: 'Atenção em saúde' },
  { value: 'elevado', label: 'Risco elevado' },
];

function parseDate(value: string): Date {
  if (!value) return new Date();
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function formatDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateLabel(value: string): string {
  if (!value) return 'Sem validade definida';
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function fileUrl(path: string): string | null {
  const raw = path.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const apiUrl = API_URL;
  const baseUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
}

function isImageFile(path?: string | null): boolean {
  const raw = (path ?? '').toLowerCase();
  return raw.endsWith('.jpg')
    || raw.endsWith('.jpeg')
    || raw.endsWith('.png')
    || raw.endsWith('.webp')
    || raw.endsWith('.heic')
    || raw.endsWith('.heif');
}

function extractErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const maybeError = error as {
      response?: {
        data?: {
          error?: {
            message?: string;
          };
        };
      };
      message?: string;
    };
    const apiMessage = maybeError.response?.data?.error?.message?.trim();
    if (apiMessage) return apiMessage;
    const message = maybeError.message?.trim();
    if (message) return message;
  }

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  return 'Não foi possível salvar a validação.';
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function monthLabel(date: Date): string {
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function buildCalendarDays(anchor: Date): Array<{ date: Date; inMonth: boolean }> {
  const firstDayOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const startWeekday = firstDayOfMonth.getDay();
  const gridStart = new Date(firstDayOfMonth);
  gridStart.setDate(firstDayOfMonth.getDate() - startWeekday);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return {
      date,
      inMonth: date.getMonth() === anchor.getMonth(),
    };
  });
}

function riskTone(risco: string | null): { backgroundColor: string; color: string; icon: keyof typeof MaterialCommunityIcons.glyphMap } {
  if (risco === 'elevado') {
    return {
      backgroundColor: 'rgba(255,68,68,0.16)',
      color: colors.status.critical,
      icon: 'alert',
    };
  }
  if (risco === 'atencao') {
    return {
      backgroundColor: 'rgba(245,166,35,0.16)',
      color: colors.brand.accent,
      icon: 'alert-circle',
    };
  }
  return {
    backgroundColor: 'rgba(0,200,81,0.16)',
    color: colors.status.active,
    icon: 'shield-check',
  };
}

function formatMetric(value: string | number | null | undefined, suffix: string): string | null {
  if (value == null || value === '') return null;
  return `${value} ${suffix}`;
}

export function HakunaDocumentoReviewScreen({ route, navigation }: Props) {
  const { documentId } = route.params;
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const canEditRisk = canManageFireHealthRisk(user);
  const selectedEventoId = useHakunaStore((state) => state.selectedEventoId);
  const hasSelectedEvento = selectedEventoId > 0;
  const documentQuery = useQuery({
    queryKey: ['hakuna', 'documento', documentId, selectedEventoId],
    queryFn: () => fetchFireDocument(documentId, selectedEventoId),
    enabled: hasSelectedEvento,
  });

  const [status, setStatus] = useState<Exclude<FireDocumentReviewStatus, 'todos'>>('pendente');
  const [validadeAte, setValidadeAte] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [riscoEventoNivel, setRiscoEventoNivel] = useState('');
  const [riscoEventoObservacoes, setRiscoEventoObservacoes] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(new Date());
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [showFileModal, setShowFileModal] = useState(false);

  useEffect(() => {
    const documento = documentQuery.data;
    if (!documento) return;
    setStatus(documento.status);
    setValidadeAte(documento.validade_ate ?? '');
    setObservacoes(documento.observacoes ?? '');
    setRiscoEventoNivel(documento.risco_evento_nivel ?? '');
    setRiscoEventoObservacoes(documento.risco_evento_observacoes ?? '');
    const parsedDate = parseDate(documento.validade_ate ?? '');
    setDraftDate(parsedDate);
    setCalendarMonth(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
  }, [documentQuery.data]);

  const reviewMutation = useMutation({
    mutationFn: () => reviewFireDocument({
      id: documentId,
      evento_id: selectedEventoId,
      status,
      validade_ate: validadeAte.trim() || undefined,
      observacoes: observacoes.trim() || undefined,
      risco_evento_nivel: canEditRisk ? riscoEventoNivel : undefined,
      risco_evento_observacoes: canEditRisk ? (riscoEventoObservacoes.trim() || undefined) : undefined,
    }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['hakuna', 'documento', documentId, selectedEventoId], updated);
      await queryClient.invalidateQueries({ queryKey: ['hakuna', 'documentos'] });
      Alert.alert('Validação salva', 'O documento foi atualizado com sucesso.');
      navigation.setOptions({ title: updated.nome?.trim() || 'Revisar documento' });
    },
    onError: (error) => {
      Alert.alert('Erro', extractErrorMessage(error));
    },
  });

  const documento = documentQuery.data;
  const arquivoUrl = useMemo(
    () => fileUrl(documento?.arquivo_path ?? ''),
    [documento?.arquivo_path],
  );
  const arquivoIsImage = useMemo(
    () => isImageFile(documento?.arquivo_path ?? ''),
    [documento?.arquivo_path],
  );
  const calendarDays = useMemo(
    () => buildCalendarDays(calendarMonth),
    [calendarMonth],
  );

  const pdfViewerUrl = useMemo((): string | null => {
    if (!arquivoUrl || arquivoIsImage) return null;
    if (Platform.OS === 'android') {
      return `https://docs.google.com/gviewer?embedded=true&url=${encodeURIComponent(arquivoUrl)}`;
    }
    return arquivoUrl;
  }, [arquivoUrl, arquivoIsImage]);

  const handleOpenDatePicker = () => {
    const parsedDate = parseDate(validadeAte);
    setDraftDate(parsedDate);
    setCalendarMonth(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
    setShowDatePicker(true);
  };

  const handleConfirmDate = () => {
    setValidadeAte(formatDate(draftDate));
    setShowDatePicker(false);
  };

  const handleCancelDate = () => {
    setDraftDate(parseDate(validadeAte));
    setShowDatePicker(false);
  };

  useEffect(() => {
    if (documento?.nome) {
      navigation.setOptions({ title: documento.nome });
    }
  }, [documento?.nome, navigation]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!hasSelectedEvento ? (
          <Card>
            <Text style={styles.errorText}>Selecione uma missão FIRE ativa antes de revisar documentos.</Text>
            <Button
              label="Selecionar missão FIRE"
              onPress={() => navigation.navigate('HakunaSync')}
              fullWidth
              style={styles.fileButton}
            />
          </Card>
        ) : null}

        {hasSelectedEvento && documentQuery.isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brand.primary} />
          </View>
        ) : null}

        {hasSelectedEvento && documentQuery.isError ? (
          <Card>
            <Text style={styles.errorText}>Não foi possível carregar este documento.</Text>
          </Card>
        ) : null}

        {hasSelectedEvento && documento ? (
          <>
            <Card style={styles.heroCard}>
              <View style={[styles.riskBanner, { backgroundColor: riskTone(documento.risco).backgroundColor }]}>
                <MaterialCommunityIcons
                  name={riskTone(documento.risco).icon}
                  size={18}
                  color={riskTone(documento.risco).color}
                />
                <View style={styles.riskBannerContent}>
                  <Text style={[styles.riskBannerTitle, { color: riskTone(documento.risco).color }]}>
                    {documento.risco_label ?? (documento.risco === 'elevado' ? 'Risco elevado' : documento.risco === 'atencao' ? 'Atenção em saúde' : 'Sem risco relevante')}
                  </Text>
                  <Text style={styles.riskOriginText}>
                    {documento.risco_origem === 'hakuna_evento'
                      ? 'Risco definido pelo Hakuna para este FIRE'
                      : 'Risco automático a partir do prontuário'}
                  </Text>
                  <View style={styles.riskMetricsRow}>
                    {documento.imc != null ? <Text style={styles.riskMetric}>IMC {documento.imc.toFixed(1)}</Text> : null}
                    {documento.peso ? <Text style={styles.riskMetric}>{formatMetric(documento.peso, 'kg')}</Text> : null}
                    {documento.altura ? <Text style={styles.riskMetric}>{formatMetric(documento.altura, 'm')}</Text> : null}
                  </View>
                </View>
              </View>
              <Text style={styles.name}>{documento.nome}</Text>
              <Text style={styles.emailText}>{documento.email || 'Sem e-mail'}</Text>
              <View style={styles.heroBadges}>
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>
                    {documento.numero_legendario ? `LGND ${documento.numero_legendario}` : 'Sem número LGND'}
                  </Text>
                </View>
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>
                    {documento.tipo === 'atestado_medico' ? 'Atestado médico' : 'Certificado teórico'}
                  </Text>
                </View>
              </View>
              {!!documento.validado_por_nome && (
                <Text style={styles.metaReview}>Última revisão: {documento.validado_por_nome}</Text>
              )}
              {!!arquivoUrl && arquivoIsImage ? (
                <Pressable style={styles.previewWrap} onPress={() => setShowFileModal(true)}>
                  <Image source={{ uri: arquivoUrl }} style={styles.previewImage} resizeMode="contain" />
                </Pressable>
              ) : null}
              {!arquivoUrl ? (
                <Text style={styles.fileUnavailable}>Arquivo não enviado ou indisponível para este documento.</Text>
              ) : null}
              {!!arquivoUrl && (
                <Button
                  label={arquivoIsImage ? 'Abrir imagem' : 'Abrir arquivo'}
                  variant="secondary"
                  onPress={() => setShowFileModal(true)}
                  style={styles.fileButton}
                />
              )}
            </Card>

            <Card style={styles.formCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Status</Text>
                <Text style={styles.sectionHint}>Defina o resultado da revisão</Text>
              </View>
              <View style={styles.chipsRow}>
                {STATUS_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.chip, status === option.value && styles.chipActive]}
                    onPress={() => setStatus(option.value)}
                  >
                    <Text style={[styles.chipText, status === option.value && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Validade</Text>
                <View style={styles.valueCard}>
                  <Text style={[styles.valueText, !validadeAte && styles.valueTextMuted]}>
                    {validadeAte ? formatDateLabel(validadeAte) : 'Sem validade definida'}
                  </Text>
                </View>
                <View style={styles.inlineActions}>
                  <Button
                    label={validadeAte ? 'Alterar data' : 'Selecionar data'}
                    variant="secondary"
                    onPress={handleOpenDatePicker}
                    style={styles.inlineActionPrimary}
                  />
                  {validadeAte ? (
                    <Button
                      label="Limpar"
                      variant="ghost"
                      onPress={() => setValidadeAte('')}
                      style={styles.inlineActionSecondary}
                    />
                  ) : null}
                </View>
              </View>

              <Input
                label="Observações"
                value={observacoes}
                onChangeText={setObservacoes}
                placeholder="Motivo, ajuste ou orientação"
                multiline
                textAlignVertical="top"
                style={styles.textArea}
              />
              {canEditRisk ? (
                <>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Risco no Evento</Text>
                    <Text style={styles.sectionHint}>Substitui o risco automático apenas na missão FIRE selecionada</Text>
                  </View>
                  <View style={styles.riskOptionStack}>
                    {EVENT_RISK_OPTIONS.map((option) => {
                      const active = riscoEventoNivel === option.value;
                      return (
                        <TouchableOpacity
                          key={option.value || 'auto'}
                          style={[styles.riskOption, active && styles.riskOptionActive]}
                          onPress={() => setRiscoEventoNivel(option.value)}
                        >
                          <Text style={[styles.riskOptionText, active && styles.riskOptionTextActive]}>
                            {option.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Input
                    label="Observação clínica do evento"
                    value={riscoEventoObservacoes}
                    onChangeText={setRiscoEventoObservacoes}
                    placeholder="Sinalização do Hakuna para este FIRE"
                    multiline
                    textAlignVertical="top"
                    style={styles.textArea}
                  />
                </>
              ) : null}
              <Button
                label={reviewMutation.isPending ? 'Salvando...' : 'Salvar validação'}
                onPress={() => reviewMutation.mutate()}
                loading={reviewMutation.isPending}
                fullWidth
              />
            </Card>
          </>
        ) : null}
      </ScrollView>

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={handleCancelDate}
      >
        <Pressable style={styles.modalBackdrop} onPress={handleCancelDate}>
          <Pressable style={styles.modalCard} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.modalTitle}>Selecionar validade</Text>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.calendarNav}
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
              >
                <Text style={styles.calendarNavText}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.calendarMonth}>{monthLabel(calendarMonth)}</Text>
              <TouchableOpacity
                style={styles.calendarNav}
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
              >
                <Text style={styles.calendarNavText}>›</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.weekdaysRow}>
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((label, index) => (
                <Text key={`${label}-${index}`} style={styles.weekdayText}>{label}</Text>
              ))}
            </View>
            <View style={styles.calendarGrid}>
              {calendarDays.map(({ date, inMonth }) => {
                const selected = sameDay(date, draftDate);
                return (
                  <TouchableOpacity
                    key={date.toISOString()}
                    style={styles.calendarCell}
                    onPress={() => setDraftDate(date)}
                  >
                    <View style={[styles.calendarCellInner, selected && styles.calendarCellInnerSelected]}>
                      <Text style={[
                        styles.calendarCellText,
                        !inMonth && styles.calendarCellTextMuted,
                        selected && styles.calendarCellTextSelected,
                      ]}>
                        {date.getDate()}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.selectedDateText}>Selecionado: {formatDateLabel(formatDate(draftDate))}</Text>
            <View style={styles.modalActions}>
              <Button
                label="Cancelar"
                variant="ghost"
                onPress={handleCancelDate}
                style={styles.dateActionButton}
              />
              <Button
                label="Confirmar"
                onPress={handleConfirmDate}
                style={styles.dateActionButton}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showFileModal}
        animationType="slide"
        onRequestClose={() => setShowFileModal(false)}
        statusBarTranslucent
      >
        <View style={styles.fileModalScreen}>
          <TouchableOpacity
            style={[styles.fileModalClose, { top: insets.top + 8, right: spacing.md }]}
            onPress={() => setShowFileModal(false)}
          >
            <MaterialCommunityIcons name="close" size={22} color="#fff" />
          </TouchableOpacity>

          {arquivoIsImage && !!arquivoUrl ? (
            <Image
              source={{ uri: arquivoUrl }}
              style={styles.fileModalImage}
              resizeMode="contain"
            />
          ) : null}

          {!arquivoIsImage && !!pdfViewerUrl ? (
            <WebView
              source={{ uri: pdfViewerUrl }}
              style={styles.fileModalWebView}
              startInLoadingState
              renderLoading={() => (
                <ActivityIndicator
                  style={StyleSheet.absoluteFill}
                  color={colors.brand.primary}
                  size="large"
                />
              )}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.md, gap: spacing.md },
  loadingWrap: { paddingVertical: spacing.xl },
  errorText: { color: colors.status.critical, fontSize: 14 },
  heroCard: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  riskBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: 14,
    padding: spacing.md,
  },
  riskBannerContent: { flex: 1, gap: 4 },
  riskBannerTitle: { fontSize: 14, fontWeight: '800' },
  riskOriginText: { color: colors.text.secondary, fontSize: 12 },
  riskMetricsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  riskMetric: { color: colors.text.primary, fontSize: 12, fontWeight: '700' },
  name: { color: colors.text.primary, fontSize: 22, fontWeight: '800' },
  emailText: { color: colors.text.secondary, fontSize: 15 },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  heroBadge: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroBadgeText: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  metaReview: { color: colors.text.secondary, fontSize: 13 },
  fileUnavailable: { color: colors.text.secondary, fontSize: 13, marginTop: spacing.md },
  fileButton: { marginTop: spacing.md },
  previewWrap: {
    marginTop: spacing.md,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
  },
  previewImage: {
    width: '100%',
    height: 320,
    backgroundColor: colors.background.elevated,
  },
  formCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    color: colors.text.primary,
    fontSize: 24,
    fontWeight: '800',
  },
  sectionHint: {
    color: colors.text.secondary,
    fontSize: 13,
  },
  chipsRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flex: 1,
    minHeight: 52,
    borderRadius: 999,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.18)',
  },
  chipText: { color: colors.text.secondary, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.text.primary },
  riskOptionStack: { gap: spacing.sm },
  riskOption: {
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
    justifyContent: 'center',
  },
  riskOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.18)',
  },
  riskOptionText: {
    color: colors.text.secondary,
    fontSize: 14,
    fontWeight: '700',
  },
  riskOptionTextActive: {
    color: colors.text.primary,
  },
  fieldBlock: {
    gap: spacing.sm,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  valueCard: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  valueText: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  valueTextMuted: {
    color: colors.text.muted,
    fontWeight: '500',
  },
  inlineActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineActionPrimary: { flex: 1 },
  inlineActionSecondary: { minWidth: 110 },
  dateActionButton: { flex: 1 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.background.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  modalTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  calendarNav: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.elevated,
  },
  calendarNavText: {
    color: colors.text.primary,
    fontSize: 24,
    fontWeight: '700',
  },
  calendarMonth: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    color: colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  calendarCell: {
    width: `${100 / 7}%`,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCellInner: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCellInnerSelected: {
    backgroundColor: colors.brand.primary,
  },
  calendarCellText: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  calendarCellTextMuted: {
    color: colors.text.muted,
  },
  calendarCellTextSelected: {
    color: colors.text.primary,
    fontWeight: '800',
  },
  selectedDateText: {
    color: colors.text.secondary,
    fontSize: 13,
    marginBottom: spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  textArea: { minHeight: 96, paddingTop: spacing.sm },
  fileModalScreen: {
    flex: 1,
    backgroundColor: '#000',
  },
  fileModalClose: {
    position: 'absolute',
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileModalImage: {
    flex: 1,
    width: '100%',
  },
  fileModalWebView: {
    flex: 1,
    backgroundColor: '#fff',
  },
});
