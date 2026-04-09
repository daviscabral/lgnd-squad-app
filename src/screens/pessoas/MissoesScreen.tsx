import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useOperationalContext } from '@/hooks/useOperationalContext';
import { Alocacao, Missao, TeamOption, ShiftOption, meService, MissionNotification } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, FLOATING_OPERATIONAL_HEADER_HEIGHT } from '@/components/ui/FloatingOperationalHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function MissoesScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [selectedEquipeId, setSelectedEquipeId] = useState<number | null>(null);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);
  const [observacoes, setObservacoes] = useState('');

  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    alocacoes,
    alocacoesQuery,
    missoes,
    missionJoin,
    missionJoinQuery,
    missionNotifications,
  } = useOperationalContext({
    withAllocations: true,
    withMissions: true,
    withMissionJoin: true,
    withNotifications: true,
  });
  const isLoading = alocacoesQuery.isLoading;
  const error = alocacoesQuery.error;
  const data = alocacoes;
  const missoesData = missoes;
  const request = missionJoin?.solicitacao ?? null;

  const requestMutation = useMutation({
    mutationFn: () => meService.solicitarIngressoMissao({
      evento_id: eventoAtivo!.id,
      equipe_id: selectedEquipeId ?? undefined,
      turno_id: selectedTurnoId ?? undefined,
      observacoes: observacoes.trim() || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'ingresso-missao', eventoAtivo?.id] });
      Alert.alert('Solicitação enviada', 'A coordenação vai analisar seu ingresso na missão e poderá alocar ou realocar conforme a necessidade.');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível enviar sua solicitação agora.';
      Alert.alert('Erro', msg);
    },
  });

  const markNotificationRead = useMutation({
    mutationFn: (id: number) => meService.marcarNotificacaoLida(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
    },
  });

  return (
    <View style={styles.flex}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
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
              Você está no evento, mas ainda não foi vinculado a uma equipe. O check-in registra sua presença, mas não cria alocação de missão.
            </Text>
            <Text style={styles.emptyHint}>
              Para aparecer em "Minhas Missões", é necessário cadastro/alocação em equipe pela coordenação ou um fluxo futuro de autoingresso.
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && data && data.alocacoes.length === 0 && (
          <MissionJoinCard
            request={request}
            equipes={missionJoin?.equipes ?? []}
            turnos={missionJoin?.turnos ?? []}
            selectedEquipeId={selectedEquipeId}
            selectedTurnoId={selectedTurnoId}
            observacoes={observacoes}
            loading={missionJoinQuery.isLoading || requestMutation.isPending}
            onEquipeSelect={setSelectedEquipeId}
            onTurnoSelect={setSelectedTurnoId}
            onObservacoesChange={setObservacoes}
            onSubmit={() => {
              if (!eventoAtivo) return;
              requestMutation.mutate();
            }}
          />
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

        {!!missionNotifications.length && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="bullhorn-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>MENSAGENS DA MISSÃO</Text>
            </View>
            {missionNotifications.map((notification) => (
              <MissionNotificationCard
                key={notification.id}
                notification={notification}
                onPress={() => {
                  if (!notification.lido_em) {
                    markNotificationRead.mutate(notification.id);
                  }
                }}
              />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function MissionNotificationCard({
  notification,
  onPress,
}: {
  notification: MissionNotification;
  onPress: () => void;
}) {
  const isUnread = !notification.lido_em;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <Card style={isUnread ? [styles.notificationCard, styles.notificationCardUnread] as any : styles.notificationCard}>
        <View style={styles.notifTopRow}>
          <Text style={styles.notifTitle}>{notification.titulo}</Text>
          <View style={[
            styles.statusBadge,
            isUnread ? styles.notificationUnread : styles.notificationRead,
          ]}>
            <Text style={styles.statusText}>{isUnread ? 'NOVA' : 'LIDA'}</Text>
          </View>
        </View>
        {!!notification.equipe_nome && (
          <Text style={styles.notifMeta}>Equipe: {notification.equipe_nome}</Text>
        )}
        <Text style={styles.notifBody}>{notification.mensagem}</Text>
      </Card>
    </TouchableOpacity>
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

function MissionJoinCard({
  request,
  equipes,
  turnos,
  selectedEquipeId,
  selectedTurnoId,
  observacoes,
  loading,
  onEquipeSelect,
  onTurnoSelect,
  onObservacoesChange,
  onSubmit,
}: {
  request: { status: string; equipe_nome: string; turno_nome: string; observacoes: string } | null;
  equipes: TeamOption[];
  turnos: ShiftOption[];
  selectedEquipeId: number | null;
  selectedTurnoId: number | null;
  observacoes: string;
  loading: boolean;
  onEquipeSelect: (id: number | null) => void;
  onTurnoSelect: (id: number | null) => void;
  onObservacoesChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const hasPendingRequest = request?.status === 'PENDENTE';

  return (
    <Card style={styles.joinCard}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="account-plus-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.sectionTitle}>INGRESSO NA MISSÃO</Text>
      </View>

      {request && (
        <View style={styles.requestStatusBox}>
          <Text style={styles.requestStatusTitle}>Status atual: {request.status}</Text>
          {!!request.equipe_nome && (
            <Text style={styles.requestStatusText}>Equipe solicitada: {request.equipe_nome}</Text>
          )}
          {!!request.turno_nome && (
            <Text style={styles.requestStatusText}>Turno desejado: {request.turno_nome}</Text>
          )}
          {!!request.observacoes && (
            <Text style={styles.requestStatusText}>Observações: {request.observacoes}</Text>
          )}
        </View>
      )}

      <Text style={styles.joinLabel}>Equipe desejada</Text>
      <View style={styles.choiceList}>
        {equipes.map((equipe) => (
          <TouchableOpacity
            key={equipe.id}
            onPress={() => onEquipeSelect(selectedEquipeId === equipe.id ? null : equipe.id)}
            style={[
              styles.choiceChip,
              selectedEquipeId === equipe.id && styles.choiceChipActive,
            ]}
            activeOpacity={0.8}
          >
            <Text style={[
              styles.choiceChipText,
              selectedEquipeId === equipe.id && styles.choiceChipTextActive,
            ]}>
              {equipe.nome}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {!!turnos.length && (
        <>
          <Text style={styles.joinLabel}>Turno desejado</Text>
          <View style={styles.choiceList}>
            {turnos.map((turno) => (
              <TouchableOpacity
                key={turno.id}
                onPress={() => onTurnoSelect(selectedTurnoId === turno.id ? null : turno.id)}
                style={[
                  styles.choiceChip,
                  selectedTurnoId === turno.id && styles.choiceChipActive,
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.choiceChipText,
                  selectedTurnoId === turno.id && styles.choiceChipTextActive,
                ]}>
                  {turno.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Input
        label="Observações"
        placeholder="Ex.: posso apoiar à noite, tenho veículo, experiência em apoio..."
        value={observacoes}
        onChangeText={onObservacoesChange}
        multiline
        numberOfLines={3}
        containerStyle={styles.noteInput}
      />

      <Button
        label={hasPendingRequest ? 'ATUALIZAR SOLICITAÇÃO' : 'SOLICITAR INGRESSO'}
        onPress={onSubmit}
        loading={loading}
        fullWidth
      />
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
  emptyHint: {
    fontSize: 12, color: colors.text.muted, textAlign: 'center', lineHeight: 18,
    paddingHorizontal: spacing.xl,
  },
  joinCard: { gap: spacing.md },
  requestStatusBox: {
    backgroundColor: 'rgba(245,166,35,0.10)',
    borderWidth: 1,
    borderColor: colors.status.standby,
    borderRadius: 10,
    padding: spacing.md,
    gap: spacing.xs,
  },
  requestStatusTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  requestStatusText: { fontSize: 12, color: colors.text.secondary, lineHeight: 17 },
  joinLabel: { fontSize: 12, fontWeight: '700', color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 1 },
  choiceList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choiceChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  choiceChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  choiceChipText: { color: colors.text.secondary, fontSize: 13, fontWeight: '600' },
  choiceChipTextActive: { color: colors.text.primary },
  noteInput: { marginTop: spacing.xs },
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
  notificationCard: { gap: spacing.xs },
  notificationCardUnread: { borderColor: colors.brand.primary },
  notificationUnread: { backgroundColor: 'rgba(200,16,46,0.15)' },
  notificationRead: { backgroundColor: colors.background.surface },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  notifTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
  },
  notifMeta: {
    fontSize: 12,
    color: colors.text.muted,
  },
  notifBody: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },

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
