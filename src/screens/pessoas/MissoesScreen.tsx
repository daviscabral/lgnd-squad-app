import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { useAuthStore } from '@/store/auth.store';
import { Alocacao, Missao, TeamOption, ShiftOption, meService, MissionNotification, MissionManagementState } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useNetworkStore } from '@/store/network.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function MissoesScreen() {
  const insets = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const isSuperadmin = currentUser?.roles?.includes('superadmin') ?? false;
  const isOffline = useNetworkStore((state) => state.isOffline);
  const [selectedEquipeId, setSelectedEquipeId] = useState<number | null>(null);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);
  const [observacoes, setObservacoes] = useState('');
  const [selectedManagerEquipeId, setSelectedManagerEquipeId] = useState<number | null>(null);
  const [selectedParticipantId, setSelectedParticipantId] = useState<number | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedManagerTurnoId, setSelectedManagerTurnoId] = useState<number | null>(null);
  const [managerEquipeDropdownOpen, setManagerEquipeDropdownOpen] = useState(false);
  const [managerTurnoDropdownOpen, setManagerTurnoDropdownOpen] = useState(false);
  const [managerMissionTitle, setManagerMissionTitle] = useState('');
  const [managerMissionDescription, setManagerMissionDescription] = useState('');
  const [managerMissionMode, setManagerMissionMode] = useState<'AVULSA' | 'DIARIA'>('AVULSA');
  const [managerMissionStartAt, setManagerMissionStartAt] = useState('');
  const [managerMissionDeadlineAt, setManagerMissionDeadlineAt] = useState('');
  const [missionDatePickerField, setMissionDatePickerField] = useState<'start' | 'deadline' | null>(null);
  const [missionDatePickerMode, setMissionDatePickerMode] = useState<'date' | 'time'>('date');
  const [missionDatePickerValue, setMissionDatePickerValue] = useState(new Date());
  const [managerMissionRecurringStartDate, setManagerMissionRecurringStartDate] = useState('');
  const [managerMissionRecurringEndDate, setManagerMissionRecurringEndDate] = useState('');
  const [managerMissionRecurringStartTime, setManagerMissionRecurringStartTime] = useState('08:00');
  const [managerMissionRecurringDeadlineTime, setManagerMissionRecurringDeadlineTime] = useState('');
  const [managerMissionType, setManagerMissionType] = useState<'TODOS' | 'QUALQUER'>('TODOS');
  const [managerMissionTargetUsuarioIds, setManagerMissionTargetUsuarioIds] = useState<number[]>([]);
  const [editingMissionId, setEditingMissionId] = useState<number | null>(null);
  const [managerMessageTitle, setManagerMessageTitle] = useState('');
  const [managerMessageBody, setManagerMessageBody] = useState('');
  const [managerMessageTargetUsuarioId, setManagerMessageTargetUsuarioId] = useState<number | null>(null);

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
    hasCachedOperationalData,
    refreshContext,
  } = useOperationalContext({
    withAllocations: true,
    withMissions: true,
    withMissionJoin: true,
    withNotifications: true,
  });
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: refreshContext,
  });
  const isLoading = alocacoesQuery.isLoading && !alocacoes;
  const error = alocacoesQuery.error && !alocacoes && !hasCachedOperationalData ? alocacoesQuery.error : null;
  const data = alocacoes;
  const missoesData = missoes;
  const request = missionJoin?.solicitacao ?? null;
  const managementQuery = useQuery<MissionManagementState>({
    queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id, selectedManagerEquipeId],
    queryFn: () => meService.gestaoMissoes(eventoAtivo?.id, selectedManagerEquipeId ?? undefined),
    enabled: !!eventoAtivo?.id,
    staleTime: 15_000,
  });
  const [cachedManagementData, setCachedManagementData] = useState<MissionManagementState | undefined>(undefined);
  useEffect(() => {
    if (managementQuery.data) {
      setCachedManagementData(managementQuery.data);
    }
  }, [managementQuery.data]);
  const managementData = managementQuery.data ?? cachedManagementData;
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: eventosDisponiveis.length > 0,
  });
  const missionAlertLabelByEventId = Object.fromEntries(
    missionEventAlerts.alerts.map((alert) => [alert.eventId, alert.label]),
  );
  const markMissionAssignmentsViewed = useMutation({
    mutationFn: (eventId: number) => meService.marcarMissoesVisualizadas(eventId),
    onSuccess: (_, eventId) => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventId] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventId] });
    },
  });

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
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
  });
  const toggleMissionStatus = useMutation({
    mutationFn: (missaoId: number) => meService.toggleMissao(missaoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível atualizar o status da tarefa agora.';
      if (code === 'MISSAO_VENCIDA' || code === 'MISSAO_REABERTURA_PRAZO_VENCIDO') {
        Alert.alert('Prazo expirado', msg);
      } else {
        Alert.alert('Erro', msg);
      }
    },
  });

  const assumirMissao = useMutation({
    mutationFn: (missaoId: number) => meService.assumirMissao(missaoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível assumir a tarefa agora.';
      Alert.alert('Erro', msg);
    },
  });

  const managementAction = useMutation({
    mutationFn: (payload: Record<string, unknown>) => meService.acaoGestaoMissoes(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'alocacoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível concluir a ação de coordenação.';
      Alert.alert('Erro', msg);
    },
  });

  useEffect(() => {
    if (!eventoAtivo?.id || markMissionAssignmentsViewed.isPending || isOffline) {
      return;
    }

    const hasUnreadAssignments = missoesData.some((missao) => !missao.visualizada);
    if (!hasUnreadAssignments) {
      return;
    }

    markMissionAssignmentsViewed.mutate(eventoAtivo.id);
  }, [eventoAtivo?.id, isOffline, markMissionAssignmentsViewed, missoesData]);

  useEffect(() => {
    if (!managementData?.selected_equipe_id) {
      return;
    }

    setSelectedManagerEquipeId((current) => current ?? managementData.selected_equipe_id ?? null);
  }, [managementData?.selected_equipe_id]);

  useEffect(() => {
    setEditingMissionId(null);
    setManagerMissionTitle('');
    setManagerMissionDescription('');
    setManagerMissionStartAt('');
    setManagerMissionDeadlineAt('');
    setManagerMissionRecurringStartDate('');
    setManagerMissionRecurringEndDate('');
    setManagerMissionRecurringStartTime('08:00');
    setManagerMissionRecurringDeadlineTime('');
    setManagerMissionMode('AVULSA');
    setManagerMissionType('TODOS');
    setManagerMissionTargetUsuarioIds([]);
    setManagerMessageTargetUsuarioId(null);
  }, [selectedManagerEquipeId]);

  useEffect(() => {
    if (!managementData || !selectedParticipantId) {
      return;
    }

    const selectedParticipant = managementData.participantes.find(
      (participant) => participant.usuario_id === selectedParticipantId,
    );

    if (!selectedParticipant) {
      setSelectedParticipantId(null);
      setParticipantSearch('');
    }
  }, [managementData, selectedParticipantId]);

  const deferredParticipantSearch = React.useDeferredValue(participantSearch.trim().toLowerCase());
  const selectedParticipant = managementData?.participantes.find(
    (participant) => participant.usuario_id === selectedParticipantId,
  ) ?? null;
  const selectedManagerTurno = managementData?.turnos.find(
    (turno) => turno.id === selectedManagerTurnoId,
  ) ?? null;
  const filteredParticipants = deferredParticipantSearch.length === 0
    ? []
    : managementData?.participantes
      .filter((participant) => {
        if (participant.usuario_id === selectedParticipantId) return false;
        if (participant.equipe_id !== null) return false;

        const haystack = [
          participant.nome,
          participant.funcao,
          participant.equipe_nome,
          participant.turno_nome,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return haystack.includes(deferredParticipantSearch);
      })
      .slice(0, 8) ?? [];

  const showOfflineReadOnlyAlert = () => {
    Alert.alert('Sem internet', 'O app está offline. As missões e mensagens ficam disponíveis apenas para leitura até a conexão voltar.');
  };

  const padDateTimePart = (value: number) => String(value).padStart(2, '0');
  const formatDateTimeValue = (value: Date) => (
    `${value.getFullYear()}-${padDateTimePart(value.getMonth() + 1)}-${padDateTimePart(value.getDate())} ` +
    `${padDateTimePart(value.getHours())}:${padDateTimePart(value.getMinutes())}`
  );
  const parseDateTimeValue = (value: string): Date | null => {
    if (!value.trim()) return null;
    const normalized = value.includes('T') ? value : value.replace(' ', 'T');
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };
  const formatDateTimeLabel = (value: string, placeholder: string) => {
    const parsed = parseDateTimeValue(value);
    if (!parsed) return placeholder;
    return parsed.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };
  const openMissionDateTimePicker = (field: 'start' | 'deadline') => {
    const currentValue = field === 'start' ? managerMissionStartAt : managerMissionDeadlineAt;
    setMissionDatePickerValue(parseDateTimeValue(currentValue) ?? new Date());
    setMissionDatePickerField(field);
    setMissionDatePickerMode('date');
  };
  const applyMissionDateTimeValue = () => {
    const formatted = formatDateTimeValue(missionDatePickerValue);
    if (missionDatePickerField === 'start') {
      setManagerMissionStartAt(formatted);
    }
    if (missionDatePickerField === 'deadline') {
      setManagerMissionDeadlineAt(formatted);
    }
    setMissionDatePickerField(null);
  };
  const clearMissionDateTimeValue = () => {
    if (missionDatePickerField === 'start') {
      setManagerMissionStartAt('');
    }
    if (missionDatePickerField === 'deadline') {
      setManagerMissionDeadlineAt('');
    }
    setMissionDatePickerField(null);
  };
  const handleMissionDateTimeChange = (_event: DateTimePickerEvent, selectedValue?: Date) => {
    if (!selectedValue) return;
    setMissionDatePickerValue(selectedValue);
  };
  const resetManagerMissionForm = React.useCallback(() => {
    setEditingMissionId(null);
    setManagerMissionTitle('');
    setManagerMissionDescription('');
    setManagerMissionStartAt('');
    setManagerMissionDeadlineAt('');
    setManagerMissionRecurringStartDate('');
    setManagerMissionRecurringEndDate('');
    setManagerMissionRecurringStartTime('08:00');
    setManagerMissionRecurringDeadlineTime('');
    setManagerMissionMode('AVULSA');
    setManagerMissionType('TODOS');
    setManagerMissionTargetUsuarioIds([]);
  }, []);
  const startEditingMission = React.useCallback((missao: MissionManagementState['missoes'][number]) => {
    setEditingMissionId(missao.id);
    setManagerMissionTitle(missao.titulo ?? '');
    setManagerMissionDescription(missao.descricao ?? '');
    setManagerMissionStartAt(missao.inicio_at ?? '');
    setManagerMissionDeadlineAt(missao.prazo_at ?? '');
    setManagerMissionMode('AVULSA');
    setManagerMissionRecurringStartDate('');
    setManagerMissionRecurringEndDate('');
    setManagerMissionRecurringStartTime('08:00');
    setManagerMissionRecurringDeadlineTime('');
    setManagerMissionTargetUsuarioIds(missao.usuario_ids ?? (missao.usuario_id ? [missao.usuario_id] : []));
    setManagerMissionType((missao.tipo_conclusao ?? 'TODOS') === 'QUALQUER' ? 'QUALQUER' : 'TODOS');
  }, []);

  return (
    <View style={styles.flex}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
        missionAlertBadge={missionEventAlerts.badge}
        missionAlertLabelByEventId={missionAlertLabelByEventId}
      />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />

      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[styles.content, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.lg }]}
      >
        {missionEventAlerts.hasOtherEventAlert && (
          <Card style={styles.switchAlertCard}>
            <View style={styles.switchAlertHeader}>
              <MaterialCommunityIcons name="bell-alert-outline" size={18} color={colors.brand.primary} />
              <Text style={styles.switchAlertTitle}>Há missão pedindo atenção em outro evento</Text>
            </View>
            <Text style={styles.switchAlertText}>
              Toque no seletor de missão no topo para trocar de evento e ver sua nova alocação ou mensagens pendentes.
            </Text>
          </Card>
        )}

        {isLoading && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brand.primary} size="large" />
          </View>
        )}

        {error && (
          <Card style={styles.errorCard}>
            <MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.status.critical} />
            <Text style={styles.errorText}>Não foi possível carregar as missões.</Text>
          </Card>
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
              if (isOffline) {
                showOfflineReadOnlyAlert();
                return;
              }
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
              <MissaoCard
                key={m.id}
                missao={m}
                currentUserId={currentUser?.id ?? 0}
                disabled={isOffline || toggleMissionStatus.isPending || assumirMissao.isPending}
                onToggle={() => {
                  if (isOffline) {
                    showOfflineReadOnlyAlert();
                    return;
                  }
                  toggleMissionStatus.mutate(m.id);
                }}
                onAssumirTarefa={() => {
                  if (isOffline) {
                    showOfflineReadOnlyAlert();
                    return;
                  }
                  assumirMissao.mutate(m.id);
                }}
              />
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
                  if (isOffline) {
                    return;
                  }
                  if (!notification.lido_em) {
                    markNotificationRead.mutate(notification.id);
                  }
                }}
              />
            ))}
          </>
        )}

        {managementData?.can_manage && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="shield-account-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>GESTÃO DA EQUIPE</Text>
            </View>

            {!!managementData.equipes.length && (
              <Card style={styles.joinCard}>
                <Text style={styles.joinLabel}>Equipe em gestão</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  activeOpacity={0.8}
                  onPress={() => setManagerEquipeDropdownOpen((open) => !open)}
                >
                  <Text style={[
                    styles.dropdownTriggerText,
                    selectedManagerEquipeId === null && styles.dropdownTriggerPlaceholder,
                  ]}>
                    {selectedManagerEquipeId === 0
                      ? 'Todas as equipes'
                      : managementData.equipes.find((equipe) => equipe.id === selectedManagerEquipeId)?.nome ?? 'Selecione a equipe'}
                  </Text>
                  <MaterialCommunityIcons
                    name={managerEquipeDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.text.muted}
                  />
                </TouchableOpacity>
                {managerEquipeDropdownOpen && (
                  <View style={styles.autocompleteList}>
                    {isSuperadmin && (
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedManagerEquipeId(0);
                          setManagerEquipeDropdownOpen(false);
                        }}
                        style={[styles.autocompleteOption, styles.autocompleteOptionFirst]}
                      >
                        <Text style={styles.autocompleteOptionTitle}>Todas as equipes</Text>
                      </TouchableOpacity>
                    )}
                    {managementData.equipes.map((equipe, index) => (
                      <TouchableOpacity
                        key={equipe.id}
                        onPress={() => {
                          setSelectedManagerEquipeId(equipe.id);
                          setManagerEquipeDropdownOpen(false);
                        }}
                        style={[
                          styles.autocompleteOption,
                          !isSuperadmin && index === 0 && styles.autocompleteOptionFirst,
                        ]}
                      >
                        <Text style={styles.autocompleteOptionTitle}>{equipe.nome}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </Card>
            )}

            {selectedManagerEquipeId !== 0 && <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>Atribuições</Text>
              <Input
                label="Servidor"
                value={participantSearch}
                onChangeText={(value) => {
                  setParticipantSearch(value);
                  if (selectedParticipantId) {
                    setSelectedParticipantId(null);
                  }
                }}
                placeholder="Busque por nome, função, equipe ou turno"
                autoCapitalize="words"
                autoCorrect={false}
              />
              {!!selectedParticipant && (
                <View style={styles.selectedParticipantCard}>
                  <View style={styles.selectedParticipantContent}>
                    <Text style={styles.managerRowTitle}>{selectedParticipant.nome}</Text>
                    <Text style={styles.managerRowMeta}>
                      {selectedParticipant.funcao || 'Sem função'}
                      {selectedParticipant.equipe_nome ? ` • ${selectedParticipant.equipe_nome}` : ''}
                      {selectedParticipant.turno_nome ? ` • ${selectedParticipant.turno_nome}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedParticipantId(null);
                      setParticipantSearch('');
                    }}
                    style={styles.selectedParticipantClear}
                  >
                    <MaterialCommunityIcons name="close-circle-outline" size={20} color={colors.text.muted} />
                  </TouchableOpacity>
                </View>
              )}
              {!!filteredParticipants.length && (
                <View style={styles.autocompleteList}>
                  {filteredParticipants.map((participant, index) => (
                    <TouchableOpacity
                      key={participant.usuario_id}
                      onPress={() => {
                        setSelectedParticipantId(participant.usuario_id);
                        setParticipantSearch('');
                      }}
                      style={[
                        styles.autocompleteOption,
                        index === 0 && styles.autocompleteOptionFirst,
                      ]}
                    >
                      <Text style={styles.autocompleteOptionTitle}>{participant.nome}</Text>
                      <Text style={styles.autocompleteOptionMeta}>
                        {participant.funcao || 'Sem função'}
                        {participant.equipe_nome ? ` • ${participant.equipe_nome}` : ''}
                        {participant.turno_nome ? ` • ${participant.turno_nome}` : ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {participantSearch.trim().length > 0 && !filteredParticipants.length && !selectedParticipant && (
                <Text style={styles.autocompleteEmpty}>Nenhum servidor encontrado.</Text>
              )}
              {!!managementData.turnos.length && (
                <>
                  <Text style={styles.joinLabel}>Turno</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    activeOpacity={0.8}
                    onPress={() => setManagerTurnoDropdownOpen((open) => !open)}
                  >
                    <Text style={[
                      styles.dropdownTriggerText,
                      !selectedManagerTurno && styles.dropdownTriggerPlaceholder,
                    ]}>
                      {selectedManagerTurno?.nome ?? 'Sem turno'}
                    </Text>
                    <MaterialCommunityIcons
                      name={managerTurnoDropdownOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.text.muted}
                    />
                  </TouchableOpacity>
                  {managerTurnoDropdownOpen && (
                    <View style={styles.autocompleteList}>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedManagerTurnoId(null);
                          setManagerTurnoDropdownOpen(false);
                        }}
                        style={[styles.autocompleteOption, styles.autocompleteOptionFirst]}
                      >
                        <Text style={styles.autocompleteOptionTitle}>Sem turno</Text>
                      </TouchableOpacity>
                      {managementData.turnos.map((turno) => (
                        <TouchableOpacity
                          key={turno.id}
                          onPress={() => {
                            setSelectedManagerTurnoId(turno.id);
                            setManagerTurnoDropdownOpen(false);
                          }}
                          style={styles.autocompleteOption}
                        >
                          <Text style={styles.autocompleteOptionTitle}>{turno.nome}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}
              <Button
                label="SALVAR ATRIBUIÇÃO"
                variant="secondary"
                onPress={() => {
                  if (!eventoAtivo?.id || !selectedManagerEquipeId || !selectedParticipantId) return;
                  if (isOffline) {
                    showOfflineReadOnlyAlert();
                    return;
                  }
                  managementAction.mutate({
                    action: 'save_alocacao',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    usuario_id: selectedParticipantId,
                    turno_id: selectedManagerTurnoId ?? undefined,
                  });
                }}
                disabled={isOffline || !selectedManagerEquipeId || !selectedParticipantId || managementAction.isPending}
              />
              <Text style={styles.joinLabel}>Membros da equipe</Text>
              {!managementData.alocacoes.length && (
                <Text style={styles.autocompleteEmpty}>Nenhum membro alocado nesta equipe.</Text>
              )}
              {!!managementData.alocacoes.length && managementData.alocacoes.map((allocation) => (
                <View key={allocation.usuario_id} style={styles.managerRow}>
                  <View style={styles.managerRowContent}>
                    <Text style={styles.managerRowTitle}>{allocation.nome}</Text>
                    <Text style={styles.managerRowMeta}>{allocation.turno || 'Sem turno'}</Text>
                  </View>
                  {allocation.usuario_id !== (currentUser?.id ?? 0) && (
                    <TouchableOpacity
                      onPress={() => {
                        if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                        if (isOffline) {
                          showOfflineReadOnlyAlert();
                          return;
                        }
                        Alert.alert(
                          'Remover membro',
                          `Deseja remover ${allocation.nome} desta equipe?`,
                          [
                            { text: 'Cancelar', style: 'cancel' },
                            {
                              text: 'Remover',
                              style: 'destructive',
                              onPress: () => {
                                managementAction.mutate({
                                  action: 'remove_alocacao',
                                  evento_id: eventoAtivo.id,
                                  equipe_id: selectedManagerEquipeId,
                                  usuario_id: allocation.usuario_id,
                                });
                              },
                            },
                          ],
                        );
                      }}
                    >
                      <MaterialCommunityIcons name="account-remove-outline" size={20} color={colors.status.critical} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </Card>}

            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>{editingMissionId ? 'Editar missão' : 'Nova missão'}</Text>
              <Input label="Título da missão" value={managerMissionTitle} onChangeText={setManagerMissionTitle} />
              <Input label="Descrição" value={managerMissionDescription} onChangeText={setManagerMissionDescription} multiline numberOfLines={3} />
              {editingMissionId !== null && (
                <Text style={styles.requestStatusText}>
                  No app, a edição altera título, descrição, início e prazo. Para mudar equipe, destinatário ou tipo de conclusão, use a web.
                </Text>
              )}
              <View style={styles.choiceList}>
                {(['AVULSA', 'DIARIA'] as const).map((mode) => (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => {
                      if (editingMissionId !== null) return;
                      setManagerMissionMode(mode);
                    }}
                    style={[styles.choiceChip, managerMissionMode === mode && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMissionMode === mode && styles.choiceChipTextActive]}>
                      {mode === 'AVULSA' ? 'Avulsa' : 'Recorrente diária'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {managerMissionMode === 'AVULSA' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Início (opcional)</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      activeOpacity={0.8}
                      onPress={() => openMissionDateTimePicker('start')}
                    >
                      <Text style={[
                        styles.dropdownTriggerText,
                        !managerMissionStartAt && styles.dropdownTriggerPlaceholder,
                      ]}>
                        {formatDateTimeLabel(managerMissionStartAt, 'Selecione data e hora')}
                      </Text>
                      <MaterialCommunityIcons name="calendar-clock-outline" size={18} color={colors.text.muted} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Prazo (opcional)</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      activeOpacity={0.8}
                      onPress={() => openMissionDateTimePicker('deadline')}
                    >
                      <Text style={[
                        styles.dropdownTriggerText,
                        !managerMissionDeadlineAt && styles.dropdownTriggerPlaceholder,
                      ]}>
                        {formatDateTimeLabel(managerMissionDeadlineAt, 'Selecione data e hora')}
                      </Text>
                      <MaterialCommunityIcons name="calendar-clock-outline" size={18} color={colors.text.muted} />
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Input
                    label="Data inicial da recorrência"
                    value={managerMissionRecurringStartDate}
                    onChangeText={setManagerMissionRecurringStartDate}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label="Data final da recorrência (opcional)"
                    value={managerMissionRecurringEndDate}
                    onChangeText={setManagerMissionRecurringEndDate}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label="Hora de início diária"
                    value={managerMissionRecurringStartTime}
                    onChangeText={setManagerMissionRecurringStartTime}
                    placeholder="08:00"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label="Hora de prazo diária (opcional)"
                    value={managerMissionRecurringDeadlineTime}
                    onChangeText={setManagerMissionRecurringDeadlineTime}
                    placeholder="12:00"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </>
              )}
              <>
                <View style={styles.choiceList}>
                  <TouchableOpacity
                    onPress={() => setManagerMissionTargetUsuarioIds([])}
                    style={[styles.choiceChip, managerMissionTargetUsuarioIds.length === 0 && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMissionTargetUsuarioIds.length === 0 && styles.choiceChipTextActive]}>
                      Equipe toda
                    </Text>
                  </TouchableOpacity>
                  {(managementData?.alocacoes ?? []).map((a) => (
                    <TouchableOpacity
                      key={a.usuario_id}
                      onPress={() => {
                        setManagerMissionTargetUsuarioIds((current) => (
                          current.includes(a.usuario_id)
                            ? current.filter((id) => id !== a.usuario_id)
                            : [...current, a.usuario_id]
                        ));
                      }}
                      style={[styles.choiceChip, managerMissionTargetUsuarioIds.includes(a.usuario_id) && styles.choiceChipActive]}
                    >
                      <Text style={[styles.choiceChipText, managerMissionTargetUsuarioIds.includes(a.usuario_id) && styles.choiceChipTextActive]} numberOfLines={1}>
                        {a.nome.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>CONCLUSÃO</Text>
                <View style={styles.choiceList}>
                  {(['TODOS', 'QUALQUER'] as const).map((type) => (
                    <TouchableOpacity
                      key={type}
                      onPress={() => setManagerMissionType(type)}
                      style={[styles.choiceChip, managerMissionType === type && styles.choiceChipActive]}
                    >
                      <Text style={[styles.choiceChipText, managerMissionType === type && styles.choiceChipTextActive]}>
                        {type === 'TODOS' ? 'Todos os membros' : 'Qualquer membro'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
              <Button
                label={editingMissionId !== null ? 'SALVAR EDIÇÃO' : 'CRIAR MISSÃO'}
                onPress={() => {
                  if (!eventoAtivo?.id || selectedManagerEquipeId === null || !managerMissionTitle.trim()) return;
                  if (isOffline) {
                    showOfflineReadOnlyAlert();
                    return;
                  }
                  managementAction.mutate({
                    action: editingMissionId !== null ? 'update_missao' : 'create_missao',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    missao_id: editingMissionId ?? undefined,
                    titulo: managerMissionTitle.trim(),
                    descricao: managerMissionDescription.trim(),
                    usuario_ids: managerMissionTargetUsuarioIds.length ? managerMissionTargetUsuarioIds : undefined,
                    tipo_conclusao: managerMissionType,
                    inicio_at: managerMissionMode === 'AVULSA'
                      ? managerMissionStartAt.trim() || undefined
                      : undefined,
                    prazo_at: managerMissionMode === 'AVULSA'
                      ? managerMissionDeadlineAt.trim() || undefined
                      : undefined,
                    recorrente_diaria: managerMissionMode === 'DIARIA' ? 1 : undefined,
                    recorrencia_data_inicio: managerMissionMode === 'DIARIA'
                      ? managerMissionRecurringStartDate.trim() || undefined
                      : undefined,
                    recorrencia_data_fim: managerMissionMode === 'DIARIA'
                      ? managerMissionRecurringEndDate.trim() || undefined
                      : undefined,
                    recorrencia_inicio_hora: managerMissionMode === 'DIARIA'
                      ? managerMissionRecurringStartTime.trim() || undefined
                      : undefined,
                    recorrencia_prazo_hora: managerMissionMode === 'DIARIA'
                      ? managerMissionRecurringDeadlineTime.trim() || undefined
                      : undefined,
                  }, {
                    onSuccess: () => {
                      resetManagerMissionForm();
                    },
                  });
                }}
                disabled={isOffline || selectedManagerEquipeId === null || !managerMissionTitle.trim() || managementAction.isPending}
              />
              {editingMissionId !== null && (
                <TouchableOpacity onPress={resetManagerMissionForm} style={styles.miniAction}>
                  <Text style={styles.miniActionText}>Cancelar edição</Text>
                </TouchableOpacity>
              )}
              {managementData.missoes.filter(m => !m.recorrente_id).map((missao) => (
                <View key={missao.id} style={styles.managerBlock}>
                  <Text style={styles.managerRowTitle}>{missao.titulo}</Text>
                  {!!missao.descricao && <Text style={styles.managerRowMeta}>{missao.descricao}</Text>}
                  {!!(missao.usuario_ids?.length || missao.usuario_id) && (
                    <Text style={styles.managerRowMeta}>
                      Para: {missao.usuario_nomes?.length
                        ? missao.usuario_nomes.join(', ')
                        : (missao.usuario_id
                          ? managementData.alocacoes.find(a => a.usuario_id === missao.usuario_id)?.nome ?? `#${missao.usuario_id}`
                          : '')}
                    </Text>
                  )}
                  {!!missao.recorrente_id && (
                    <Text style={styles.managerRowMeta}>
                      Recorrente diária
                      {missao.competencia_data ? ` · competência ${new Date(missao.competencia_data).toLocaleDateString('pt-BR')}` : ''}
                    </Text>
                  )}
                  {!!missao.inicio_at && (
                    <Text style={styles.managerRowMeta}>
                      Início: {new Date(missao.inicio_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  )}
                  <View style={styles.choiceList}>
                    <TouchableOpacity
                      onPress={() => startEditingMission(missao)}
                      style={styles.miniAction}
                    >
                      <Text style={styles.miniActionText}>Editar</Text>
                    </TouchableOpacity>
                    {(missao.tipo_conclusao !== 'TODOS' || missao.status === 'CONCLUIDA') && (
                      <TouchableOpacity
                        onPress={() => {
                          if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                          if (isOffline) {
                            showOfflineReadOnlyAlert();
                            return;
                          }
                          managementAction.mutate({
                            action: missao.status === 'CONCLUIDA' ? 'reativar_missao' : 'concluir_missao',
                            evento_id: eventoAtivo.id,
                            equipe_id: selectedManagerEquipeId,
                            missao_id: missao.id,
                          });
                        }}
                        style={styles.miniAction}
                      >
                        <Text style={styles.miniActionText}>{missao.status === 'CONCLUIDA' ? 'Reativar' : 'Concluir'}</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => {
                        if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                        if (isOffline) {
                          showOfflineReadOnlyAlert();
                          return;
                        }
                        Alert.alert(
                          'Remover missão',
                          `Deseja remover a missão "${missao.titulo}"? Esta ação não pode ser desfeita.`,
                          [
                            { text: 'Cancelar', style: 'cancel' },
                            {
                              text: 'Remover',
                              style: 'destructive',
                              onPress: () => {
                                managementAction.mutate({
                                  action: 'delete_missao',
                                  evento_id: eventoAtivo.id,
                                  equipe_id: selectedManagerEquipeId,
                                  missao_id: missao.id,
                                }, {
                                  onSuccess: () => {
                                    if (editingMissionId === missao.id) {
                                      resetManagerMissionForm();
                                    }
                                  },
                                });
                              },
                            },
                          ],
                        );
                      }}
                      style={styles.miniAction}
                    >
                      <Text style={styles.miniActionText}>Remover</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              {!!managementData.recorrencias.length && (
                <>
                  <Text style={styles.joinLabel}>Recorrências diárias</Text>
                  {managementData.recorrencias.map((recorrencia) => (
                    <View key={recorrencia.id} style={styles.managerBlock}>
                      <Text style={styles.managerRowTitle}>{recorrencia.titulo}</Text>
                      <Text style={styles.managerRowMeta}>
                        {recorrencia.equipe_nome} · {recorrencia.inicio_hora.slice(0, 5)}
                        {recorrencia.prazo_hora ? ` → ${recorrencia.prazo_hora.slice(0, 5)}` : ''}
                      </Text>
                      <Text style={styles.managerRowMeta}>
                        {new Date(recorrencia.data_inicio).toLocaleDateString('pt-BR')}
                        {recorrencia.data_fim ? ` até ${new Date(recorrencia.data_fim).toLocaleDateString('pt-BR')}` : ''}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                          if (isOffline) {
                            showOfflineReadOnlyAlert();
                            return;
                          }
                          Alert.alert(
                            'Remover recorrência',
                            `Deseja remover a recorrência "${recorrencia.titulo}"? Todas as missões diárias geradas por ela serão excluídas.`,
                            [
                              { text: 'Cancelar', style: 'cancel' },
                              {
                                text: 'Remover',
                                style: 'destructive',
                                onPress: () => {
                                  managementAction.mutate({
                                    action: 'delete_recorrencia',
                                    evento_id: eventoAtivo.id,
                                    equipe_id: selectedManagerEquipeId,
                                    recorrencia_id: recorrencia.id,
                                  });
                                },
                              },
                            ],
                          );
                        }}
                        style={styles.miniAction}
                      >
                        <Text style={styles.miniActionText}>Remover recorrência</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </>
              )}
            </Card>

            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>Mensagem da equipe</Text>
              <Input label="Título" value={managerMessageTitle} onChangeText={setManagerMessageTitle} />
              <Input label="Mensagem" value={managerMessageBody} onChangeText={setManagerMessageBody} multiline numberOfLines={4} />
              <Text style={styles.fieldLabel}>PARA</Text>
              <View style={styles.choiceList}>
                <TouchableOpacity
                  onPress={() => setManagerMessageTargetUsuarioId(null)}
                  style={[styles.choiceChip, managerMessageTargetUsuarioId === null && styles.choiceChipActive]}
                >
                  <Text style={[styles.choiceChipText, managerMessageTargetUsuarioId === null && styles.choiceChipTextActive]}>
                    Equipe toda
                  </Text>
                </TouchableOpacity>
                {(managementData?.alocacoes ?? []).map((a) => (
                  <TouchableOpacity
                    key={a.usuario_id}
                    onPress={() => setManagerMessageTargetUsuarioId(a.usuario_id)}
                    style={[styles.choiceChip, managerMessageTargetUsuarioId === a.usuario_id && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMessageTargetUsuarioId === a.usuario_id && styles.choiceChipTextActive]} numberOfLines={1}>
                      {a.nome.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Button
                label="ENVIAR MENSAGEM"
                variant="secondary"
                onPress={() => {
                  if (!eventoAtivo?.id || !selectedManagerEquipeId || !managerMessageTitle.trim() || !managerMessageBody.trim()) return;
                  if (isOffline) {
                    showOfflineReadOnlyAlert();
                    return;
                  }
                  managementAction.mutate({
                    action: 'send_mensagem',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    titulo: managerMessageTitle.trim(),
                    mensagem: managerMessageBody.trim(),
                    usuario_id: managerMessageTargetUsuarioId ?? undefined,
                  }, {
                    onSuccess: () => {
                      setManagerMessageTitle('');
                      setManagerMessageBody('');
                      setManagerMessageTargetUsuarioId(null);
                    },
                  });
                }}
                disabled={isOffline || selectedManagerEquipeId === null || !managerMessageTitle.trim() || !managerMessageBody.trim() || managementAction.isPending}
              />
              {managementData.mensagens.map((mensagem) => (
                <View key={mensagem.id} style={styles.managerBlock}>
                  <Text style={styles.managerRowTitle}>{mensagem.titulo}</Text>
                  <Text style={styles.managerRowMeta}>{mensagem.mensagem}</Text>
                  <Text style={styles.managerRowMeta}>
                    Para: {mensagem.usuario_nome ?? mensagem.equipe_nome}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                      if (isOffline) {
                        showOfflineReadOnlyAlert();
                        return;
                      }
                      managementAction.mutate({
                        action: 'delete_mensagem',
                        evento_id: eventoAtivo.id,
                        equipe_id: selectedManagerEquipeId,
                        mensagem_id: mensagem.id,
                      });
                    }}
                    style={styles.miniAction}
                  >
                    <Text style={styles.miniActionText}>Excluir</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>

      <Modal
        visible={!!missionDatePickerField}
        transparent
        animationType="slide"
        onRequestClose={() => setMissionDatePickerField(null)}
      >
        <Pressable style={styles.dtpOverlay} onPress={() => setMissionDatePickerField(null)}>
          <Pressable style={styles.dtpSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>
                {missionDatePickerField === 'start' ? 'Início' : 'Prazo'}
              </Text>
              <TouchableOpacity onPress={() => setMissionDatePickerField(null)} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.choiceList}>
              <TouchableOpacity
                onPress={() => setMissionDatePickerMode('date')}
                style={[styles.choiceChip, missionDatePickerMode === 'date' && styles.choiceChipActive]}
              >
                <Text style={[styles.choiceChipText, missionDatePickerMode === 'date' && styles.choiceChipTextActive]}>Data</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMissionDatePickerMode('time')}
                style={[styles.choiceChip, missionDatePickerMode === 'time' && styles.choiceChipActive]}
              >
                <Text style={[styles.choiceChipText, missionDatePickerMode === 'time' && styles.choiceChipTextActive]}>Hora</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              value={missionDatePickerValue}
              mode={missionDatePickerMode}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant="dark"
              onChange={handleMissionDateTimeChange}
              style={styles.dtpPicker}
            />
            <View style={styles.dtpActions}>
              <TouchableOpacity onPress={applyMissionDateTimeValue} style={styles.miniAction}>
                <Text style={styles.miniActionText}>Aplicar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={clearMissionDateTimeValue} style={styles.miniAction}>
                <Text style={styles.miniActionText}>Limpar</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
      <Card style={[
        styles.notificationCard,
        isUnread ? styles.notificationCardUnread : styles.notificationCardRead,
      ] as any}>
        <View style={styles.notifTopRow}>
          <Text style={[styles.notifTitle, !isUnread && styles.notifTitleRead]}>
            {notification.titulo}
          </Text>
          <View style={[
            styles.statusBadge,
            isUnread ? styles.notificationUnread : styles.notificationRead,
          ]}>
            <Text style={styles.statusText}>{isUnread ? 'NOVA' : 'LIDA'}</Text>
          </View>
        </View>
        {(!!notification.usuario_nome || !!notification.equipe_nome) && (
          <Text style={styles.notifMeta}>
            {notification.usuario_nome
              ? `Para: ${notification.usuario_nome}`
              : `Equipe: ${notification.equipe_nome}`}
          </Text>
        )}
        <Text style={[styles.notifBody, !isUnread && styles.notifBodyRead]}>
          {notification.mensagem}
        </Text>
      </Card>
    </TouchableOpacity>
  );
}

function MissaoCard({
  missao,
  currentUserId,
  onToggle,
  onAssumirTarefa,
  disabled,
}: {
  missao: Missao;
  currentUserId: number;
  onToggle: () => void;
  onAssumirTarefa: () => void;
  disabled?: boolean;
}) {
  const [membrosExpanded, setMembrosExpanded] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  const targetUserIds = missao.usuario_ids?.length ? missao.usuario_ids : (missao.usuario_id ? [missao.usuario_id] : []);
  const isIndividual = targetUserIds.length > 0;
  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const missaoEncerrada = missao.status === 'CONCLUIDA';
  const emExecucao = missao.status === 'EM_EXECUCAO';
  const euSouExecutor = isQualquer && missao.executor_usuario_id === currentUserId;
  const concluida = missao.status_usuario === 'CONCLUIDA';
  const encerrada = missaoEncerrada && !concluida;
  const emAndamento = missao.status_usuario === 'EM_ANDAMENTO';
  const vencida = missao.vencida;

  React.useEffect(() => {
    if (concluida || encerrada) setExpanded(false);
  }, [concluida, encerrada]);

  const isCollapsed = (concluida || encerrada) && !expanded;
  const canUndoAfterDeadline = !(vencida && concluida);

  // For QUALQUER: can the current user toggle? Only if they are executor.
  // For TODOS: always toggleable unless mission is closed.
  const podeToggle = !missaoEncerrada && (
    isQualquer
      ? euSouExecutor && (emExecucao || emAndamento || (concluida && canUndoAfterDeadline))
      : (!concluida || canUndoAfterDeadline)
  );
  const visibleMembros = isIndividual
    ? missao.membros.filter((m) => targetUserIds.includes(m.usuario_id))
    : missao.membros;
  const hasOtherPendingMembers = !isQualquer && visibleMembros.some(
    (m) => m.usuario_id !== currentUserId && m.status_membro !== 'CONCLUIDA',
  );
  const markingWillCloseMission = !concluida && (isQualquer || !hasOtherPendingMembers);
  const metaIcon = isIndividual ? 'account' : 'account-group';
  const metaLabel = isIndividual ? 'Para você' : missao.equipe_nome;

  const handleToggle = () => {
    if (markingWillCloseMission) {
      Alert.alert(
        'Confirmar conclusão',
        vencida
          ? 'Esta missão está fora do prazo. Ao concluir, isso será registrado na missão.'
          : isQualquer
          ? 'Tem certeza que deseja marcar esta missão como concluída? Esta ação não poderá ser desfeita.'
          : 'Ao marcar sua parte como feita, a missão será concluída para toda a equipe. Esta ação não poderá ser desfeita.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Concluir', style: 'destructive', onPress: onToggle },
        ],
      );
      return;
    }

    onToggle();
  };

  // Show "Assumir" when QUALQUER + ATIVA + user hasn't assumed yet
  const podeAssumir = isQualquer && missao.status === 'ATIVA';

  // Urgency background based on time remaining (only for active, assigned missions)
  const urgency = React.useMemo(() => {
    if (!missao.prazo_at || concluida || vencida) return null;
    if (isQualquer && !euSouExecutor) return null;
    const msLeft = new Date(missao.prazo_at).getTime() - Date.now();
    if (msLeft <= 0) return null;
    if (msLeft <= 30 * 60 * 1000) return 'critical';
    if (msLeft <= 2 * 60 * 60 * 1000) return 'warning';
    return null;
  }, [missao.prazo_at, concluida, vencida, isQualquer, euSouExecutor]);

  // Accent color
  const accentStyle = vencida
    ? styles.missaoAccentVencida
    : concluida
      ? styles.missaoAccentDone
      : emExecucao
        ? styles.missaoAccentExec
        : styles.missaoAccent;

  // Badge label
  let badgeLabel = 'PENDENTE';
  let badgeStyle = styles.statusAtiva;
  // For TODOS: personal completion ≠ mission done — badge tracks mission status, not user status.
  // For QUALQUER: user completing = mission done, so personal status drives the badge.
  const showFeita = isQualquer ? concluida : missaoEncerrada;
  if (vencida && !concluida) { badgeLabel = 'VENCIDA'; badgeStyle = styles.statusVencida; }
  else if (showFeita) { badgeLabel = 'FEITA'; badgeStyle = styles.statusDone; }
  else if (missaoEncerrada) { badgeLabel = 'ENCERRADA'; badgeStyle = styles.statusEncerrada; }
  else if (emAndamento) { badgeLabel = 'EM ANDAMENTO'; badgeStyle = styles.statusExec; }
  else if (emExecucao && !euSouExecutor) { badgeLabel = 'EM EXECUÇÃO'; badgeStyle = styles.statusExec; }

  // Helper text
  let helperText = '';
  if (vencida && concluida) {
    helperText = 'Missão concluída após o prazo. Essa conclusão não pode mais ser desfeita.';
  } else if (vencida && !concluida) {
    helperText = isIndividual
      ? 'Prazo expirado. Você ainda pode concluir esta missão; isso será registrado.'
      : 'Prazo expirado. A conclusão após o prazo será registrada.';
  } else if (missaoEncerrada && !concluida) {
    helperText = 'Missão encerrada pela coordenação.';
  } else if (isIndividual) {
    helperText = concluida
      ? ''
      : 'Toque para marcar como feita.';
  } else if (isQualquer) {
    if (missao.status === 'ATIVA') {
      helperText = 'Nenhum membro assumiu ainda.';
    } else if (emExecucao && !euSouExecutor) {
      const executor = visibleMembros.find((m) => m.usuario_id === missao.executor_usuario_id);
      helperText = executor ? `Em execução por ${executor.nome}.` : 'Em execução por outro membro.';
    } else if (euSouExecutor && emAndamento) {
      helperText = 'Toque para marcar como feita.';
    } else if (euSouExecutor && concluida) {
      helperText = missaoEncerrada || !canUndoAfterDeadline ? '' : 'Toque para desfazer a conclusão.';
    }
  } else {
    helperText = missaoEncerrada
      ? ''
      : concluida
        ? (canUndoAfterDeadline ? 'Toque para marcar como pendente.' : '')
        : hasOtherPendingMembers
          ? 'Toque para marcar sua parte como feita.'
          : 'Toque para concluir a missão para toda a equipe.';
  }

  // Members for collapse
  const showMembros = !isIndividual && visibleMembros.length > 0;
  const membrosConcluidos = visibleMembros.filter((m) => m.status_membro === 'CONCLUIDA');
  const membrosPendentes = visibleMembros.filter((m) => m.status_membro !== 'CONCLUIDA');
  const collapseLabel = isQualquer
    ? `${membrosConcluidos.length} concluíram`
    : `${membrosConcluidos.length}/${visibleMembros.length} concluídos`;

  return (
    <Card style={[
      styles.missaoCard,
      disabled && styles.cardDisabled,
      (concluida || encerrada) && styles.cardConcluida,
      urgency === 'warning' && styles.cardUrgencyWarning,
      urgency === 'critical' && styles.cardUrgencyCritical,
    ].filter(Boolean) as any}>
      <View style={accentStyle} />
      <View style={styles.alocContent}>
        {/* Title row: expands when collapsed; collapses when expanded+concluida; toggles status otherwise */}
        <TouchableOpacity
          activeOpacity={isCollapsed || concluida || encerrada ? 0.7 : (podeToggle ? 0.8 : 1)}
          onPress={
            isCollapsed
              ? () => setExpanded(true)
              : (concluida && !isQualquer && !missaoEncerrada && podeToggle)
                ? handleToggle
                : (concluida || encerrada)
                  ? () => setExpanded(false)
                  : podeToggle ? handleToggle : undefined
          }
          disabled={!isCollapsed && !concluida && !encerrada && (disabled || !podeToggle)}
        >
          <View style={styles.missaoRow}>
            <MaterialCommunityIcons
              name={concluida || encerrada ? 'check-circle' : emAndamento ? 'progress-check' : 'circle-outline'}
              size={18}
              color={concluida ? colors.status.active : encerrada ? colors.brand.primary : emAndamento ? colors.brand.accent : colors.brand.primary}
            />
            <Text style={[styles.missaoTitulo, (concluida || encerrada) && styles.missaoTituloDone]}>
              {missao.titulo}
            </Text>
          </View>
        </TouchableOpacity>

        {!isCollapsed && (
          <>
            {!!missao.descricao && (
              <Text style={[styles.missaoDesc, (concluida || encerrada) && styles.missaoDescDone]}>{missao.descricao}</Text>
            )}

            {/* Meta row */}
            <View style={styles.alocRow}>
              <MaterialCommunityIcons name={metaIcon} size={14} color={colors.text.muted} />
              <Text style={[styles.missaoMeta, (concluida || encerrada) && styles.missaoMetaDone]}>{metaLabel}</Text>
              <View style={[styles.statusBadge, badgeStyle]}>
                <Text style={styles.statusText}>{badgeLabel}</Text>
              </View>
              {isQualquer && !isIndividual && (
                <View style={styles.tipoBadge}>
                  <Text style={styles.tipoText}>QUALQUER</Text>
                </View>
              )}
            </View>

            {!!missao.prazo_at && (
              <View style={styles.prazoRow}>
                <MaterialCommunityIcons
                  name="clock-alert-outline"
                  size={12}
                  color={vencida ? colors.status.critical : colors.text.muted}
                />
                <Text style={[styles.prazoText, vencida && styles.prazoTextVencida]}>
                  Prazo: {new Date(missao.prazo_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            )}

            {!!helperText && (
              <Text style={[styles.missaoHelperText, (concluida || encerrada) && styles.missaoHelperTextDone]}>
                {helperText}
              </Text>
            )}

            {/* Assumir button (QUALQUER + ATIVA) */}
            {podeAssumir && (
              <TouchableOpacity
                style={[styles.assumirBtn, disabled && styles.cardDisabled]}
                activeOpacity={0.8}
                disabled={disabled}
                onPress={onAssumirTarefa}
              >
                <MaterialCommunityIcons name="hand-pointing-right" size={15} color="#fff" />
                <Text style={styles.assumirBtnText}>ASSUMIR TAREFA</Text>
              </TouchableOpacity>
            )}

            {/* Members collapse */}
            {showMembros && (
              <>
                <TouchableOpacity
                  style={styles.collapseRow}
                  activeOpacity={0.7}
                  onPress={() => setMembrosExpanded((v) => !v)}
                >
                  <MaterialCommunityIcons
                    name={membrosExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.text.muted}
                  />
                  <Text style={styles.collapseLabel}>{collapseLabel}</Text>
                </TouchableOpacity>

                {membrosExpanded && (
                  <View style={styles.membrosList}>
                    {membrosConcluidos.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons name="check-circle" size={13} color={colors.status.active} />
                        <Text style={[styles.membroNome, (concluida || encerrada) && styles.membroNomeDone]}>{m.nome}</Text>
                      </View>
                    ))}
                    {!isQualquer && membrosPendentes.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons
                          name={m.status_membro === 'EM_ANDAMENTO' ? 'progress-check' : 'circle-outline'}
                          size={13}
                          color={m.status_membro === 'EM_ANDAMENTO' ? colors.brand.accent : colors.text.muted}
                        />
                        <Text style={[styles.membroNome, styles.membroNomePendente]}>{m.nome}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        )}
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
  fieldGroup: { gap: spacing.xs },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 1 },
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
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderColor: colors.status.critical },
  errorText: { fontSize: 14, color: colors.status.critical, flex: 1 },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: colors.text.muted, letterSpacing: 1.2,
  },
  switchAlertCard: {
    gap: spacing.xs,
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.10)',
  },
  switchAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  switchAlertTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  switchAlertText: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  managerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  managerRowContent: { flex: 1, gap: 2 },
  managerRowTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  managerRowMeta: { fontSize: 12, color: colors.text.secondary, lineHeight: 17 },
  selectedParticipantCard: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.surface,
  },
  selectedParticipantContent: { flex: 1, gap: 2 },
  selectedParticipantClear: { padding: spacing.xs },
  dropdownTrigger: {
    marginTop: spacing.xs,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
  },
  dropdownTriggerPlaceholder: {
    color: colors.text.muted,
  },
  autocompleteList: {
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.background.surface,
  },
  autocompleteOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  autocompleteOptionFirst: {
    borderTopWidth: 0,
  },
  autocompleteOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  autocompleteOptionMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.text.muted,
  },
  autocompleteEmpty: {
    marginTop: spacing.xs,
    fontSize: 12,
    color: colors.text.muted,
  },
  managerBlock: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  dtpOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  dtpSheet: {
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  dtpHandle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  dtpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  dtpTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  dtpClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dtpPicker: { alignSelf: 'stretch', marginVertical: spacing.md },
  dtpActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  miniAction: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    backgroundColor: colors.background.surface,
  },
  miniActionText: { fontSize: 12, fontWeight: '700', color: colors.text.secondary },

  missaoCard: { padding: 0, overflow: 'hidden' },
  cardDisabled: { opacity: 0.7 },
  cardConcluida: { backgroundColor: colors.background.primary, borderColor: 'rgba(45,55,72,0.4)' },
  cardUrgencyWarning: { backgroundColor: 'rgba(245, 166, 35, 0.12)' },
  cardUrgencyCritical: { backgroundColor: 'rgba(255, 68, 68, 0.12)' },
  missaoAccent: { height: 3, backgroundColor: colors.brand.primary },
  missaoAccentDone: { height: 3, backgroundColor: colors.status.active },
  missaoAccentExec: { height: 3, backgroundColor: colors.brand.accent },
  missaoAccentVencida: { height: 3, backgroundColor: colors.status.critical },
  missaoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  missaoTitulo: { fontSize: 14, fontWeight: '600', color: colors.text.primary, flex: 1 },
  missaoTituloDone: { color: colors.text.muted, textDecorationLine: 'line-through' },
  missaoDesc: { fontSize: 13, color: colors.text.secondary, lineHeight: 18, marginLeft: 26 },
  missaoDescDone: { color: colors.text.muted },
  missaoMeta: { fontSize: 12, color: colors.text.muted, flex: 1 },
  missaoMetaDone: { opacity: 0.75 },
  missaoHelperText: { fontSize: 11, color: colors.text.muted, marginLeft: 26 },
  missaoHelperTextDone: { opacity: 0.7 },

  tipoBadge: {
    backgroundColor: 'rgba(245,166,35,0.15)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tipoText: { fontSize: 9, fontWeight: '700', color: colors.brand.accent, letterSpacing: 0.6 },

  assumirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brand.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    marginLeft: 26,
  },
  assumirBtnText: { color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 1 },

  collapseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginLeft: 26,
  },
  collapseLabel: { fontSize: 11, color: colors.text.muted },

  membrosList: { marginLeft: 26, marginTop: spacing.xs, gap: spacing.xs },
  membroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  membroNome: { fontSize: 12, color: colors.text.secondary },
  membroNomeDone: { color: colors.text.muted },
  membroNomePendente: { color: colors.text.muted },
  statusBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  statusAtiva:   { backgroundColor: 'rgba(200,16,46,0.15)' },
  statusDone:    { backgroundColor: 'rgba(0,200,81,0.12)' },
  statusExec:    { backgroundColor: 'rgba(245,166,35,0.18)' },
  statusEncerrada: { backgroundColor: 'rgba(255,255,255,0.08)' },
  statusVencida: { backgroundColor: 'rgba(200,16,46,0.25)' },
  statusText:    { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: colors.text.primary },
  prazoRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 26, marginTop: 2 },
  prazoText: { fontSize: 11, color: colors.text.muted },
  prazoTextVencida: { color: colors.status.critical, fontWeight: '600' },
  notificationCard: { gap: spacing.xs },
  notificationCardUnread: { borderColor: colors.brand.primary },
  notificationCardRead: { backgroundColor: colors.background.primary, borderColor: 'rgba(45,55,72,0.4)' },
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
  notifTitleRead: { color: colors.text.muted, fontWeight: '600' },
  notifMeta: {
    fontSize: 12,
    color: colors.text.muted,
  },
  notifBody: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  notifBodyRead: { color: colors.text.muted },

  alocCard: { padding: 0, overflow: 'hidden' },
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
