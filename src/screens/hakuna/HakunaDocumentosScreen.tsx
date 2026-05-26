import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import {
  fetchFireDocuments,
  type FireDocumentReviewRow,
  type FireDocumentReviewStatus,
  type FireDocumentReviewType,
} from '@/services/hakuna.service';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';
import { useHakunaStore } from '@/store/hakuna.store';
import { useNetworkStore } from '@/store/network.store';
import { allowedFireDocumentReviewTypes, useAuthStore } from '@/store/auth.store';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaDocumentos'>;

const STATUS_OPTIONS: Array<{ value: FireDocumentReviewStatus; label: string }> = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendente', label: 'Pendentes' },
  { value: 'valido', label: 'Válidos' },
  { value: 'invalido', label: 'Inválidos' },
];

const STATUS_LABELS: Record<Exclude<FireDocumentReviewStatus, 'todos'>, string> = {
  pendente: 'Pendente',
  valido: 'Válido',
  invalido: 'Inválido',
};

const TYPE_LABELS: Record<FireDocumentReviewType, string> = {
  atestado_medico: 'Atestado médico',
  certificado_curso_teorico_fire: 'Certificado do curso teórico',
};

function formatCpf(value?: string | null): string {
  const raw = (value ?? '').trim();
  if (!raw) return 'Sem CPF';
  const digits = raw.replace(/\D+/g, '').slice(0, 11);
  if (digits.length !== 11) return raw;
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function statusTone(status: FireDocumentReviewRow['status']): object {
  if (status === 'valido') {
    return { backgroundColor: 'rgba(0,200,81,0.16)', color: colors.status.active };
  }
  if (status === 'invalido') {
    return { backgroundColor: 'rgba(255,68,68,0.16)', color: colors.status.critical };
  }
  return { backgroundColor: 'rgba(245,166,35,0.16)', color: colors.brand.accent };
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

export function HakunaDocumentosScreen({ navigation }: Props) {
  const user = useAuthStore((state) => state.user);
  const allowedTypes = allowedFireDocumentReviewTypes(user);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<FireDocumentReviewStatus>('pendente');
  const [selectedType, setSelectedType] = useState<FireDocumentReviewType | 'todos'>(
    allowedTypes.length === 1 ? allowedTypes[0] : 'todos',
  );
  const selectedEventoId = useHakunaStore((state) => state.selectedEventoId);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const hasSelectedEvento = selectedEventoId > 0;

  React.useEffect(() => {
    if (allowedTypes.length === 1 && selectedType !== allowedTypes[0]) {
      setSelectedType(allowedTypes[0]);
    }
  }, [allowedTypes, selectedType]);

  const documentsQuery = useQuery({
    queryKey: ['hakuna', 'documentos', selectedEventoId, status, selectedType, search],
    queryFn: () => fetchFireDocuments({
      evento_id: selectedEventoId,
      status,
      tipo: selectedType,
      q: search.trim() || undefined,
    }),
    enabled: hasSelectedEvento,
  });

  const rows = useMemo(
    () => documentsQuery.data?.rows ?? [],
    [documentsQuery.data?.rows],
  );
  const scrollRefresh = useScrollEndRefresh({
    enabled: hasSelectedEvento && !isOffline,
    onRefresh: async () => {
      await documentsQuery.refetch();
    },
  });

  return (
    <View style={styles.screen}>
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Card>
          <Text style={styles.title}>Validação FIRE</Text>
          <Text style={styles.subtitle}>
            {hasSelectedEvento
              ? 'Revise os documentos enviados pelos participantes da missão FIRE selecionada.'
              : 'Selecione uma missão FIRE ativa antes de validar documentos.'}
          </Text>
          <Input
            label="Buscar"
            value={search}
            onChangeText={setSearch}
            placeholder="Nome, e-mail, CPF ou LGND"
            autoCapitalize="none"
            editable={hasSelectedEvento}
          />
          <View style={styles.chipsRow}>
            {STATUS_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[styles.chip, status === option.value && styles.chipActive]}
                onPress={() => setStatus(option.value)}
                disabled={!hasSelectedEvento}
              >
                <Text style={[styles.chipText, status === option.value && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {allowedTypes.length > 1 ? (
            <View style={styles.typeSection}>
              <Text style={styles.filterLabel}>Documento</Text>
              <View style={styles.chipsRow}>
                <TouchableOpacity
                  style={[styles.chip, selectedType === 'todos' && styles.chipActive]}
                  onPress={() => setSelectedType('todos')}
                  disabled={!hasSelectedEvento}
                >
                  <Text style={[styles.chipText, selectedType === 'todos' && styles.chipTextActive]}>
                    Todos
                  </Text>
                </TouchableOpacity>
                {allowedTypes.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.chip, selectedType === type && styles.chipActive]}
                    onPress={() => setSelectedType(type)}
                    disabled={!hasSelectedEvento}
                  >
                    <Text style={[styles.chipText, selectedType === type && styles.chipTextActive]}>
                      {TYPE_LABELS[type]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}
        </Card>

        {!hasSelectedEvento ? (
          <Card>
            <Text style={styles.emptyText}>A validação FIRE exige a seleção de uma missão FIRE ativa.</Text>
            <Button
              label="Selecionar missão FIRE"
              onPress={() => navigation.navigate('HakunaSync')}
              fullWidth
              style={styles.actionButton}
            />
          </Card>
        ) : null}

        {hasSelectedEvento && documentsQuery.isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brand.primary} />
          </View>
        ) : null}

        {hasSelectedEvento && documentsQuery.isError ? (
          <Card>
            <Text style={styles.errorText}>Não foi possível carregar os documentos agora.</Text>
          </Card>
        ) : null}

        {hasSelectedEvento && !documentsQuery.isLoading && !rows.length ? (
          <Card>
            <Text style={styles.emptyText}>Nenhum documento encontrado para este filtro.</Text>
          </Card>
        ) : null}

        {hasSelectedEvento && rows.map((row) => {
          const tone = statusTone(row.status) as { backgroundColor: string; color: string };
          const risk = riskTone(row.risco);
          const nome = row.nome?.trim() || 'Sem nome';
          const email = row.email?.trim() || 'Sem e-mail';
          const numeroLegendario = row.numero_legendario?.trim() || '';
          const docTypeLabel = TYPE_LABELS[row.tipo];
          return (
            <TouchableOpacity
              key={row.id}
              style={styles.cardTouchable}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('HakunaDocumentoReview', { documentId: row.id })}
            >
              <Card>
                <View style={styles.rowTop}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowName}>{nome}</Text>
                    <Text style={styles.rowMeta}>{email}{numeroLegendario ? `  •  LGND ${numeroLegendario}` : ''}</Text>
                    <Text style={styles.rowMeta}>CPF {formatCpf(row.cpf)}</Text>
                  </View>
                  <View style={[styles.badge, styles.statusBadge, { backgroundColor: tone.backgroundColor }]}>
                    <Text style={[styles.badgeText, { color: tone.color }]}>{STATUS_LABELS[row.status]}</Text>
                  </View>
                </View>
                <View style={styles.contentRow}>
                  <View style={styles.contentMain}>
                    <Text style={styles.sectionLabel}>Documento</Text>
                    <Text style={styles.docType}>{docTypeLabel}</Text>
                  </View>
                  <View style={styles.contentSide}>
                    <Text style={styles.sectionLabel}>Risco</Text>
                    <View style={[styles.riskPill, { backgroundColor: risk.backgroundColor }]}>
                      <MaterialCommunityIcons name={risk.icon} size={13} color={risk.color} />
                      <Text style={[styles.riskPillText, { color: risk.color }]}>
                        {row.risco_label ?? (row.risco === 'elevado' ? 'Risco elevado' : row.risco === 'atencao' ? 'Atenção em saúde' : 'Sem risco')}
                      </Text>
                    </View>
                    {row.risco_origem === 'hakuna_evento' ? <Text style={styles.riskHint}>Definido no evento</Text> : null}
                  </View>
                </View>
                <View style={styles.metricsRow}>
                  {row.imc != null ? <Text style={styles.healthMetric}>IMC {row.imc.toFixed(1)}</Text> : null}
                  {row.peso ? <Text style={styles.healthMetric}>{formatMetric(row.peso, 'kg')}</Text> : null}
                  {row.altura ? <Text style={styles.healthMetric}>{formatMetric(row.altura, 'm')}</Text> : null}
                </View>
                <View style={styles.validityBlock}>
                  <Text style={styles.sectionLabel}>Validade</Text>
                  {row.validade_ate ? (
                    <Text style={styles.validityText}>Válido até {row.validade_ate}</Text>
                  ) : (
                    <>
                      <Text style={styles.validityText}>Sem validade definida</Text>
                      <Text style={styles.validityHint}>Não reutilizar em outros eventos</Text>
                    </>
                  )}
                </View>
              </Card>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text.primary, fontSize: 22, fontWeight: '700', marginBottom: spacing.xs },
  subtitle: { color: colors.text.secondary, fontSize: 14, marginBottom: spacing.md },
  filterLabel: { color: colors.text.secondary, fontSize: 12, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.xs },
  typeSection: { marginTop: spacing.xs },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    borderRadius: 999,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
  },
  chipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.18)',
  },
  chipText: { color: colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: colors.text.primary },
  loadingWrap: { paddingVertical: spacing.lg },
  errorText: { color: colors.status.critical, fontSize: 14 },
  emptyText: { color: colors.text.secondary, fontSize: 14 },
  actionButton: { marginTop: spacing.md },
  cardTouchable: { borderRadius: 12 },
  rowTop: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', alignItems: 'flex-start' },
  rowMain: { flex: 1, gap: 2 },
  rowName: { color: colors.text.primary, fontSize: 16, fontWeight: '700' },
  rowMeta: { color: colors.text.secondary, fontSize: 12, lineHeight: 17 },
  contentRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, alignItems: 'flex-start' },
  contentMain: { flex: 1, gap: 2 },
  contentSide: { alignItems: 'flex-end', gap: 2 },
  sectionLabel: {
    color: colors.text.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  docType: { color: colors.text.primary, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  badge: { borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  statusBadge: { marginTop: 2 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  riskPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 9 },
  riskPillText: { fontSize: 11, fontWeight: '700' },
  riskHint: { color: colors.text.muted, fontSize: 11, marginTop: 4 },
  metricsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  healthMetric: {
    color: colors.text.secondary,
    fontSize: 11,
    fontWeight: '600',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  validityBlock: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 2,
  },
  validityText: { color: colors.text.secondary, fontSize: 12, fontWeight: '600' },
  validityHint: { color: colors.text.muted, fontSize: 11, lineHeight: 16 },
});
