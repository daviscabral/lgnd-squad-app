import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useEventoStore } from '@/store/evento.store';
import { meService, Alocacao, Missao } from '@/services/me.service';
import { eventoService } from '@/services/evento.service';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

export function MissoesScreen() {
  const { eventoAtivo, setEventoAtivo } = useEventoStore();

  const { data: eventoAtivoData } = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    enabled: !eventoAtivo,
  });
  useEffect(() => {
    if (eventoAtivoData) setEventoAtivo(eventoAtivoData);
  }, [eventoAtivoData]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'alocacoes', eventoAtivo?.id],
    queryFn: () => meService.alocacoes(eventoAtivo?.id),
    enabled: !!eventoAtivo,
  });

  const { data: missoesData } = useQuery({
    queryKey: ['me', 'missoes', eventoAtivo?.id],
    queryFn: () => meService.missoes(eventoAtivo?.id),
    enabled: !!eventoAtivo,
    refetchInterval: 60_000,
  });

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Minhas Missões" subtitle={eventoAtivo?.nome} />

      <ScrollView contentContainerStyle={styles.content}>
        {isLoading && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brand.primary} size="large" />
          </View>
        )}

        {error && (
          <View style={styles.center}>
            <Text style={styles.errorText}>Não foi possível carregar as missões.</Text>
          </View>
        )}

        {!isLoading && !error && !eventoAtivo && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="calendar-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>Sem missão ativa</Text>
            <Text style={styles.emptyText}>
              Você não está alocado em nenhuma missão no momento.
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && data && data.alocacoes.length === 0 && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="flag-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>Sem alocação</Text>
            <Text style={styles.emptyText}>
              Você ainda não foi alocado a uma equipe nesta missão.
            </Text>
          </View>
        )}

        {!isLoading && data?.alocacoes.map((aloc: Alocacao, idx: number) => (
          <AlocacaoCard key={idx} alocacao={aloc} eventoNome={data.evento?.nome} />
        ))}

        {/* Equipe missions */}
        {missoesData && missoesData.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="clipboard-list-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>TAREFAS DA EQUIPE</Text>
            </View>
            {missoesData.map((m: Missao) => (
              <MissaoCard key={m.id} missao={m} />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function MissaoCard({ missao }: { missao: Missao }) {
  const concluida = missao.status === 'CONCLUIDA';
  return (
    <Card style={styles.missaoCard}>
      <View style={[styles.missaoAccent, concluida && styles.missaoAccentDone]} />
      <View style={styles.alocContent}>
        <View style={styles.missaoRow}>
          <MaterialCommunityIcons
            name={concluida ? 'check-circle' : 'circle-outline'}
            size={18}
            color={concluida ? colors.status.active : colors.brand.primary}
          />
          <Text style={[styles.missaoTitulo, concluida && styles.missaoTituloDone]}>
            {missao.titulo}
          </Text>
        </View>
        {!!missao.descricao && (
          <Text style={styles.missaoDesc}>{missao.descricao}</Text>
        )}
        <View style={styles.alocRow}>
          <MaterialCommunityIcons name="account-group" size={14} color={colors.text.muted} />
          <Text style={styles.missaoMeta}>{missao.equipe_nome}</Text>
          <View style={[styles.statusBadge, concluida ? styles.statusDone : styles.statusAtiva]}>
            <Text style={styles.statusText}>{concluida ? 'CONCLUÍDA' : 'ATIVA'}</Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

function AlocacaoCard({
  alocacao,
  eventoNome,
}: {
  alocacao: Alocacao;
  eventoNome?: string;
}) {
  return (
    <Card style={styles.alocCard}>
      {/* Top accent bar */}
      <View style={styles.alocAccent} />

      <View style={styles.alocContent}>
        {/* Event */}
        {eventoNome && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="flag-variant" size={16} color={colors.brand.primary} />
            <Text style={styles.alocLabel}>MISSÃO</Text>
            <Text style={styles.alocValue}>{eventoNome}</Text>
          </View>
        )}

        {/* Team */}
        {!!alocacao.equipe && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="account-group" size={16} color={colors.text.muted} />
            <Text style={styles.alocLabel}>EQUIPE</Text>
            <Text style={styles.alocValue}>{alocacao.equipe}</Text>
          </View>
        )}

        {/* Shift */}
        {!!alocacao.turno && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="clock-outline" size={16} color={colors.text.muted} />
            <Text style={styles.alocLabel}>TURNO</Text>
            <Text style={styles.alocValue}>{alocacao.turno}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.md },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xxl },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  emptyText: {
    fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20,
    paddingHorizontal: spacing.lg,
  },
  errorText: { fontSize: 14, color: colors.status.critical },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: colors.text.muted, letterSpacing: 1.2,
  },

  missaoCard: { padding: 0, overflow: 'hidden' },
  missaoAccent: { height: 3, backgroundColor: colors.brand.primary },
  missaoAccentDone: { backgroundColor: colors.status.active },
  missaoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  missaoTitulo: { fontSize: 14, fontWeight: '600', color: colors.text.primary, flex: 1 },
  missaoTituloDone: { color: colors.text.muted, textDecorationLine: 'line-through' },
  missaoDesc: { fontSize: 13, color: colors.text.secondary, lineHeight: 18, marginLeft: 26 },
  missaoMeta: { fontSize: 12, color: colors.text.muted, flex: 1 },
  statusBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  statusAtiva: { backgroundColor: 'rgba(200,16,46,0.15)' },
  statusDone:  { backgroundColor: 'rgba(0,200,81,0.12)' },
  statusText:  { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: colors.text.primary },

  alocCard: { padding: 0, overflow: 'hidden' },
  alocAccent: {
    height: 3,
    backgroundColor: colors.brand.primary,
  },
  alocContent: { padding: spacing.md, gap: spacing.sm },
  alocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  alocLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    width: 56,
  },
  alocValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
  },
});
