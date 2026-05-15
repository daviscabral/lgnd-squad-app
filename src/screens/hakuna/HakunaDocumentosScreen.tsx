import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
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
} from '@/services/hakuna.service';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';
import { useHakunaStore } from '@/store/hakuna.store';
import { useNetworkStore } from '@/store/network.store';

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

export function HakunaDocumentosScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<FireDocumentReviewStatus>('pendente');
  const selectedEventoId = useHakunaStore((state) => state.selectedEventoId);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const hasSelectedEvento = selectedEventoId > 0;

  const documentsQuery = useQuery({
    queryKey: ['hakuna', 'documentos', selectedEventoId, status, search],
    queryFn: () => fetchFireDocuments({
      evento_id: selectedEventoId,
      status,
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
          const nome = row.nome?.trim() || 'Sem nome';
          const email = row.email?.trim() || 'Sem e-mail';
          const numeroLegendario = row.numero_legendario?.trim() || '';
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
                  <View style={[styles.badge, { backgroundColor: tone.backgroundColor }]}>
                    <Text style={[styles.badgeText, { color: tone.color }]}>{STATUS_LABELS[row.status]}</Text>
                  </View>
                </View>
                <Text style={styles.docType}>{row.tipo === 'atestado_medico' ? 'Atestado médico' : 'Certificado do curso teórico'}</Text>
                <Text style={styles.rowMeta}>
                  {row.validade_ate ? `Validade: ${row.validade_ate}` : 'Válido apenas para este fluxo'}
                </Text>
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
  rowMeta: { color: colors.text.secondary, fontSize: 13 },
  docType: { color: colors.text.primary, fontSize: 14, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.xs },
  badge: { borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  badgeText: { fontSize: 12, fontWeight: '700' },
});
