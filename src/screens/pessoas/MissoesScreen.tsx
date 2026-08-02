import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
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
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { usePersistedState } from '@/hooks/usePersistedState';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { useAuthStore } from '@/store/auth.store';
import { meService, MissionManagementState } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useNetworkStore } from '@/store/network.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MissoesStackParamList } from '@/navigation/MissoesNavigator';
import { MissionPanel } from './missoes/missoes.types';
import { missoesStyles as styles } from './missoes/missoes.styles';
import {
  parseMissionDate,
  formatMissionDate,
  missionCreatedAtTimestamp,
  formatCountLabel,
  getMissionUrgencyMeta,
} from './missoes/missoes.utils';
import { MissionNotificationCard } from './missoes/MissionNotificationCard';
import { MissaoCard } from './missoes/MissaoCard';
import { ManagedMissionCard, REMOVABLE_STATUSES } from './missoes/ManagedMissionCard';
import { MissionJoinCard } from './missoes/MissionJoinCard';
import { OverviewPanel } from './missoes/OverviewPanel';
import { TasksPanel } from './missoes/TasksPanel';
import { MessagesPanel } from './missoes/MessagesPanel';

const COMPLETED_MISSIONS_PAGE_SIZE = 10;
const MISSION_MESSAGES_PREVIEW_COUNT = 3;
const MISSION_MESSAGES_PAGE_SIZE = 10;

const MANAGED_GROUP_ORDER: Array<{
  key: MissionManagementState['missoes'][number]['status'];
  titleKey: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}> = [
  { key: 'ATIVA', titleKey: 'missoes.manage.kanban.column_ativa', icon: 'flag-outline' },
  { key: 'EM_EXECUCAO', titleKey: 'missoes.manage.kanban.column_em_execucao', icon: 'progress-clock' },
  { key: 'CONCLUIDA', titleKey: 'missoes.manage.kanban.column_concluida', icon: 'check-circle-outline' },
  { key: 'CANCELADA', titleKey: 'missoes.manage.kanban.column_cancelada', icon: 'close-circle-outline' },
];

export function MissoesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MissoesStackParamList>>();
  const route = useRoute<RouteProp<MissoesStackParamList, 'MissoesList'>>();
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
  const [managerMissionPublicoPool, setManagerMissionPublicoPool] = useState(false);
  const [managerMissionPublicoTipo, setManagerMissionPublicoTipo] = useState<'qualquer' | 'servidor' | 'participante'>('qualquer');
  const [managerMissionVagasTotal, setManagerMissionVagasTotal] = useState('');
  const [editingMissionId, setEditingMissionId] = useState<number | null>(null);
  const [managerMessageTitle, setManagerMessageTitle] = useState('');
  const [managerMessageBody, setManagerMessageBody] = useState('');
  const [managerMessageTargetUsuarioId, setManagerMessageTargetUsuarioId] = useState<number | null>(null);
  const [completedMissionsModalVisible, setCompletedMissionsModalVisible] = useState(false);
  const [completedMissionsPage, setCompletedMissionsPage] = useState(0);
  const [missionMessagesModalVisible, setMissionMessagesModalVisible] = useState(false);
  const [missionMessagesPage, setMissionMessagesPage] = useState(0);
  const [expandedManagedMissionIds, setExpandedManagedMissionIds] = useState<number[]>([]);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<{ missaoId: number; usuarioId: number; nome: string } | null>(null);
  const [removeMemberMotivo, setRemoveMemberMotivo] = useState('');
  const [removeMemberValidationError, setRemoveMemberValidationError] = useState(false);
  const [reassignTarget, setReassignTarget] = useState<{ missaoId: number; fromUsuarioId: number; fromNome: string } | null>(null);
  const [reassignToUsuarioId, setReassignToUsuarioId] = useState<number | null>(null);
  const [reassignMotivo, setReassignMotivo] = useState('');
  const [reassignPickValidationError, setReassignPickValidationError] = useState(false);
  const [reassignMotivoValidationError, setReassignMotivoValidationError] = useState(false);
  // Painéis de gestão (manage-*) são um drill-down transitório, não uma
  // "página" -- persistir um deles faria o cold start cair direto num painel
  // vazio enquanto managementData (assíncrono) ainda não carregou, mesmo
  // para quem é coordenador. Só as 3 abas principais são persistidas.
  const shouldPersistActivePanel = React.useCallback(
    (panel: MissionPanel) => !panel.startsWith('manage-'),
    [],
  );
  const [activePanel, setActivePanel] = usePersistedState<MissionPanel>(
    'ui:missoes-active-panel',
    'overview',
    shouldPersistActivePanel,
  );
  const [tasksViewMode, setTasksViewMode] = usePersistedState<'list' | 'kanban'>('ui:tasks-view-mode', 'kanban');
  const [timelineNow, setTimelineNow] = useState(() => Date.now());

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
  const reassignMission = reassignTarget
    ? managementData?.missoes.find((m) => m.id === reassignTarget.missaoId)
    : undefined;
  const reassignActiveUserIds = new Set(
    (reassignMission?.membros ?? [])
      .filter((membro) => REMOVABLE_STATUSES.includes(membro.status_membro))
      .map((membro) => membro.usuario_id),
  );
  const reassignCandidates = (managementData?.alocacoes ?? []).filter(
    (allocation) => allocation.usuario_id !== reassignTarget?.fromUsuarioId && !reassignActiveUserIds.has(allocation.usuario_id),
  );
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: eventosDisponiveis.length > 0,
  });
  const isOperationalEventActive = !!eventoAtivo && eventoAtivo.fase !== 'encerrado';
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
      Alert.alert(t('missoes.join.request_sent_title'), t('missoes.join.request_sent_body'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.join.request_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const markNotificationRead = useMutation({
    mutationFn: (id: number) => meService.marcarNotificacaoLida(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
  });
  const deleteNotification = useMutation({
    mutationFn: (id: number) => meService.deletarNotificacoes([id]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.common.error_title');
      Alert.alert(t('missoes.common.error_title'), msg);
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
      const msg = err?.response?.data?.error?.message ?? t('missoes.card.toggle_error_body');
      if (code === 'MISSAO_VENCIDA' || code === 'MISSAO_REABERTURA_PRAZO_VENCIDO') {
        Alert.alert(t('missoes.card.deadline_expired_title'), msg);
      } else {
        Alert.alert(t('missoes.common.error_title'), msg);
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
      const msg = err?.response?.data?.error?.message ?? t('missoes.card.assumir_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const invalidateMissionQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
    queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
  };

  const assumirTarefaPublica = useMutation({
    mutationFn: (missaoId: number) => meService.assumirTarefaPublica(missaoId, eventoAtivo!.id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.assumir_publica_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const iniciarMissao = useMutation({
    mutationFn: (missaoId: number) => meService.iniciarMissao(missaoId),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.iniciar_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const finalizarMissao = useMutation({
    mutationFn: (missaoId: number) => meService.finalizarMissao(missaoId),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.finalizar_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const desistirMissao = useMutation({
    mutationFn: (vars: { missaoId: number; motivo: string }) => meService.desistirMissao(vars.missaoId, vars.motivo),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.desistir_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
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
      const msg = err?.response?.data?.error?.message ?? t('missoes.manage.action_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const closeRemoveMemberModal = () => {
    setRemoveMemberTarget(null);
    setRemoveMemberMotivo('');
    setRemoveMemberValidationError(false);
  };

  const confirmRemoveMember = () => {
    if (!removeMemberTarget || !eventoAtivo?.id || !selectedManagerEquipeId) return;
    if (!removeMemberMotivo.trim()) {
      setRemoveMemberValidationError(true);
      return;
    }
    managementAction.mutate({
      action: 'remover_participante',
      evento_id: eventoAtivo.id,
      equipe_id: selectedManagerEquipeId,
      missao_id: removeMemberTarget.missaoId,
      usuario_id: removeMemberTarget.usuarioId,
      motivo: removeMemberMotivo.trim(),
    });
    closeRemoveMemberModal();
  };

  const closeReassignModal = () => {
    setReassignTarget(null);
    setReassignToUsuarioId(null);
    setReassignMotivo('');
    setReassignPickValidationError(false);
    setReassignMotivoValidationError(false);
  };

  const confirmReassign = () => {
    if (!reassignTarget || !eventoAtivo?.id || !selectedManagerEquipeId) return;
    const hasPick = reassignToUsuarioId !== null;
    const hasMotivo = !!reassignMotivo.trim();
    if (!hasPick) setReassignPickValidationError(true);
    if (!hasMotivo) setReassignMotivoValidationError(true);
    if (!hasPick || !hasMotivo) return;

    managementAction.mutate({
      action: 'reatribuir_participante',
      evento_id: eventoAtivo.id,
      equipe_id: selectedManagerEquipeId,
      missao_id: reassignTarget.missaoId,
      from_usuario_id: reassignTarget.fromUsuarioId,
      to_usuario_id: reassignToUsuarioId,
      motivo: reassignMotivo.trim(),
    });
    closeReassignModal();
  };

  useEffect(() => {
    if (!eventoAtivo?.id || !isOperationalEventActive || markMissionAssignmentsViewed.isPending || isOffline) {
      return;
    }

    const hasUnreadAssignments = missoesData.some((missao) => !missao.visualizada);
    if (!hasUnreadAssignments) {
      return;
    }

    markMissionAssignmentsViewed.mutate(eventoAtivo.id);
  }, [eventoAtivo?.id, isOffline, isOperationalEventActive, markMissionAssignmentsViewed, missoesData]);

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
  const currentUserId = currentUser?.id ?? 0;
  const orderedMissionFeed = [...missoesData].sort((left, right) => {
    const leftCompleted = left.grupo_lista === 'concluida';
    const rightCompleted = right.grupo_lista === 'concluida';
    if (leftCompleted !== rightCompleted) return leftCompleted ? 1 : -1;

    if (!leftCompleted && !rightCompleted) {
      const leftUrgency = getMissionUrgencyMeta(left, currentUserId, timelineNow, t);
      const rightUrgency = getMissionUrgencyMeta(right, currentUserId, timelineNow, t);
      if (leftUrgency.sortRank !== rightUrgency.sortRank) {
        return leftUrgency.sortRank - rightUrgency.sortRank;
      }

      const leftDeadline = parseMissionDate(left.prazo_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const rightDeadline = parseMissionDate(right.prazo_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (leftDeadline !== rightDeadline) {
        return leftDeadline - rightDeadline;
      }
    }

    return missionCreatedAtTimestamp(left) - missionCreatedAtTimestamp(right);
  });
  const incompleteMissionFeed = orderedMissionFeed.filter((missao) => missao.grupo_lista !== 'concluida');
  const completedMissionFeed = orderedMissionFeed.filter((missao) => missao.grupo_lista === 'concluida');
  const urgentMissionFeed = incompleteMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow, t).isUrgent);
  const overdueMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow, t).level === 'overdue').length;
  const criticalMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow, t).level === 'critical').length;
  const warningMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow, t).level === 'warning').length;
  const orderedMissionNotifications = [...missionNotifications].sort((left, right) => {
    const leftTimestamp = left.created_at ? new Date(left.created_at).getTime() : Number.NaN;
    const rightTimestamp = right.created_at ? new Date(right.created_at).getTime() : Number.NaN;
    const normalizedLeft = Number.isNaN(leftTimestamp) ? left.id : leftTimestamp;
    const normalizedRight = Number.isNaN(rightTimestamp) ? right.id : rightTimestamp;
    return normalizedRight - normalizedLeft;
  });
  const unreadMissionNotifications = orderedMissionNotifications.filter((notification) => !notification.lido_em);
  const overviewMetrics: Array<{ value: string; label: string; urgent: boolean }> = [
    { value: incompleteMissionFeed.length > 0 ? String(incompleteMissionFeed.length) : t('missoes.overview.metric_ok'), label: t('missoes.overview.metric_pending'), urgent: false },
    { value: urgentMissionFeed.length > 0 ? String(urgentMissionFeed.length) : t('missoes.overview.metric_ok'), label: t('missoes.overview.metric_urgent'), urgent: urgentMissionFeed.length > 0 },
    { value: completedMissionFeed.length > 0 ? String(completedMissionFeed.length) : t('missoes.overview.metric_none'), label: t('missoes.overview.metric_completed'), urgent: false },
    { value: unreadMissionNotifications.length > 0 ? String(unreadMissionNotifications.length) : t('missoes.overview.metric_none'), label: t('missoes.overview.metric_unread'), urgent: false },
  ];
  const urgentOverviewParts = [
    formatCountLabel(overdueMissionCount, t('missoes.overview.overdue_singular'), t('missoes.overview.overdue_plural')),
    formatCountLabel(criticalMissionCount, t('missoes.overview.critical_window'), t('missoes.overview.critical_window')),
    formatCountLabel(warningMissionCount, t('missoes.overview.warning_window'), t('missoes.overview.warning_window')),
  ].filter(Boolean) as string[];
  const pagedCompletedMissionFeed = completedMissionFeed.slice(
    completedMissionsPage * COMPLETED_MISSIONS_PAGE_SIZE,
    (completedMissionsPage + 1) * COMPLETED_MISSIONS_PAGE_SIZE,
  );
  const completedMissionTotalPages = Math.max(1, Math.ceil(completedMissionFeed.length / COMPLETED_MISSIONS_PAGE_SIZE));
  const visibleMissionNotifications = orderedMissionNotifications.slice(0, MISSION_MESSAGES_PREVIEW_COUNT);
  const pagedMissionNotifications = orderedMissionNotifications.slice(
    missionMessagesPage * MISSION_MESSAGES_PAGE_SIZE,
    (missionMessagesPage + 1) * MISSION_MESSAGES_PAGE_SIZE,
  );
  const missionMessagesTotalPages = Math.max(1, Math.ceil(orderedMissionNotifications.length / MISSION_MESSAGES_PAGE_SIZE));
  const managedMissionFeed = [...(managementData?.missoes.filter((missao) => !missao.recorrente_id) ?? [])]
    .sort((left, right) => missionCreatedAtTimestamp(right) - missionCreatedAtTimestamp(left));
  const groupedManagedMissions = MANAGED_GROUP_ORDER.map((group) => ({
    ...group,
    missions: managedMissionFeed.filter((missao) => missao.status === group.key),
  }));

  const toggleManagedMissionExpanded = (missaoId: number) => {
    setExpandedManagedMissionIds((current) => (
      current.includes(missaoId)
        ? current.filter((id) => id !== missaoId)
        : [...current, missaoId]
    ));
  };

  useEffect(() => {
    setCompletedMissionsPage(0);
  }, [eventoAtivo?.id, completedMissionFeed.length]);

  useEffect(() => {
    setMissionMessagesPage(0);
  }, [eventoAtivo?.id, orderedMissionNotifications.length]);

  useEffect(() => {
    setExpandedManagedMissionIds([]);
  }, [eventoAtivo?.id, selectedManagerEquipeId, managedMissionFeed.length]);

  useEffect(() => {
    setActivePanel('overview');
  }, [eventoAtivo?.id]);

  useEffect(() => {
    const intervalId = setInterval(() => setTimelineNow(Date.now()), 60_000);
    return () => clearInterval(intervalId);
  }, []);

  const showOfflineReadOnlyAlert = () => {
    Alert.alert(t('missoes.offline.title'), t('missoes.offline.body'));
  };

  const isManagementPanel = activePanel === 'manage-team' || activePanel === 'manage-missions' || activePanel === 'manage-messages';
  const managementPanelTitle =
    activePanel === 'manage-team'
      ? t('missoes.overview.entry_team_title')
      : activePanel === 'manage-missions'
        ? t('missoes.overview.entry_missions_title')
        : t('missoes.overview.entry_messages_title');

  const missionPanels: Array<{ key: MissionPanel; label: string }> = [
    { key: 'overview', label: t('missoes.panels.overview') },
    { key: 'tasks', label: incompleteMissionFeed.length ? t('missoes.panels.tasks_with_count', { count: incompleteMissionFeed.length }) : t('missoes.panels.tasks') },
  ];
  if (orderedMissionNotifications.length > 0) {
    missionPanels.push({
      key: 'messages',
      label: unreadMissionNotifications.length
        ? t('missoes.panels.messages_with_count', { count: unreadMissionNotifications.length })
        : t('missoes.panels.messages'),
    });
  }
  if (managementData?.can_manage && isManagementPanel) {
    missionPanels.push({ key: activePanel, label: managementPanelTitle });
  }

  const padDateTimePart = (value: number) => String(value).padStart(2, '0');
  const formatDateTimeValue = (value: Date) => (
    `${value.getFullYear()}-${padDateTimePart(value.getMonth() + 1)}-${padDateTimePart(value.getDate())} ` +
    `${padDateTimePart(value.getHours())}:${padDateTimePart(value.getMinutes())}`
  );
  const parseDateTimeValue = (value: string): Date | null => {
    return parseMissionDate(value);
  };
  const formatDateTimeLabel = (value: string, placeholder: string) => {
    return formatMissionDate(value) || placeholder;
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
    setManagerMissionPublicoPool(false);
    setManagerMissionPublicoTipo('qualquer');
    setManagerMissionVagasTotal('');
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
    // Edição de missão pool (equipe/tipo/vagas) não é suportada nesta versão,
    // só título/descrição/datas -- reseta pra evitar campos de pool ficarem
    // com estado de uma criação anterior ao entrar em modo de edição.
    setManagerMissionPublicoPool(false);
    setManagerMissionPublicoTipo('qualquer');
    setManagerMissionVagasTotal('');
  }, []);

  // Entrada vinda do detalhe da missão (coordenador tocou em "Editar" na
  // MissaoDetailScreen): seleciona a equipe da missão (dispara refetch de
  // managementData se for diferente da equipe atualmente selecionada),
  // espera a missão aparecer em managedMissionFeed e então abre o form de
  // edição -- limpa os params ao final pra não reabrir em re-renders.
  useEffect(() => {
    const { editMissaoId, editEquipeId } = route.params ?? {};
    if (!editMissaoId) return;

    if (editEquipeId !== undefined && selectedManagerEquipeId !== editEquipeId) {
      setSelectedManagerEquipeId(editEquipeId);
      return;
    }

    const missao = managedMissionFeed.find((m) => m.id === editMissaoId);
    if (!missao) {
      // Ainda pode aparecer quando o refetch de managementData (disparado pela
      // troca de equipe acima) terminar -- só desiste e limpa os params depois
      // que a query já assentou, senão largaria o param pendurado indefinidamente
      // pra uma missão que nunca vai aparecer (deletada, acesso perdido, etc).
      if (!managementQuery.isFetching) {
        navigation.setParams({ editMissaoId: undefined, editEquipeId: undefined });
      }
      return;
    }

    startEditingMission(missao);
    setActivePanel('manage-missions');
    navigation.setParams({ editMissaoId: undefined, editEquipeId: undefined });
  }, [route.params, selectedManagerEquipeId, managedMissionFeed, managementQuery.isFetching, startEditingMission, navigation, setActivePanel]);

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
              <Text style={styles.switchAlertTitle}>{t('missoes.empty.other_event_alert_title')}</Text>
            </View>
            <Text style={styles.switchAlertText}>
              {t('missoes.empty.other_event_alert_body')}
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
            <Text style={styles.errorText}>{t('missoes.empty.load_error')}</Text>
          </Card>
        )}

        {!isLoading && !error && !eventoAtivo && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="calendar-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>{t('missoes.empty.no_active_mission_title')}</Text>
            <Text style={styles.emptyText}>
              {t('missoes.empty.no_active_mission_body')}
            </Text>
          </View>
        )}

        {!isLoading && !!eventoAtivo && !isOperationalEventActive && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons
              name="flag-off-outline"
              size={48}
              color={colors.text.muted}
            />
            <Text style={styles.emptyTitle}>{t('missoes.empty.event_closed_title')}</Text>
            <Text style={styles.emptyText}>
              {t('missoes.empty.event_closed_body')}
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && isOperationalEventActive && data && data.alocacoes.length === 0 && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="flag-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>{t('missoes.empty.no_allocation_title')}</Text>
            <Text style={styles.emptyText}>
              {t('missoes.empty.no_allocation_body')}
            </Text>
            <Text style={styles.emptyHint}>
              {t('missoes.empty.no_allocation_hint')}
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && isOperationalEventActive && data && data.alocacoes.length === 0 && (
          <MissionJoinCard
            request={request}
            equipes={missionJoin?.equipes ?? []}
            turnos={missionJoin?.turnos ?? []}
            selectedEquipeId={selectedEquipeId}
            selectedTurnoId={selectedTurnoId}
            observacoes={observacoes}
            loading={missionJoinQuery.isLoading || requestMutation.isPending}
            isMissaoEvent={missionJoin?.tipo === 'missao'}
            requiresCandidatura={!!missionJoin?.has_vagas}
            candidaturaStatus={missionJoin?.candidatura_status ?? null}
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

        {!isLoading && !!eventoAtivo && isOperationalEventActive && missionPanels.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.panelTabsRow}>
            {missionPanels.map((panel) => (
              <React.Fragment key={panel.key}>
                <TouchableOpacity
                  style={[styles.panelTabChip, activePanel === panel.key && styles.panelTabChipActive]}
                  onPress={() => setActivePanel(panel.key)}
                >
                  <Text style={[styles.panelTabChipText, activePanel === panel.key && styles.panelTabChipTextActive]}>
                    {panel.label}
                  </Text>
                </TouchableOpacity>
                {panel.key === 'tasks' && activePanel === 'tasks' && (
                  <View style={styles.viewModeToggleTrack}>
                    <TouchableOpacity
                      style={[styles.viewModeToggleSegment, tasksViewMode === 'list' && styles.viewModeToggleSegmentActive]}
                      activeOpacity={0.8}
                      onPress={() => setTasksViewMode('list')}
                    >
                      <Text style={[styles.viewModeToggleText, tasksViewMode === 'list' && styles.viewModeToggleTextActive]}>
                        {t('missoes.tasks.view_toggle_list')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.viewModeToggleSegment, tasksViewMode === 'kanban' && styles.viewModeToggleSegmentActive]}
                      activeOpacity={0.8}
                      onPress={() => setTasksViewMode('kanban')}
                    >
                      <Text style={[styles.viewModeToggleText, tasksViewMode === 'kanban' && styles.viewModeToggleTextActive]}>
                        {t('missoes.tasks.view_toggle_kanban')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </React.Fragment>
            ))}
          </ScrollView>
        )}

        {activePanel === 'overview' && (
          <OverviewPanel
            isLoading={isLoading}
            isOperationalEventActive={isOperationalEventActive}
            data={data}
            hasEventoAtivo={!!eventoAtivo}
            incompleteMissionCount={incompleteMissionFeed.length}
            overviewMetrics={overviewMetrics}
            urgentMissionCount={urgentMissionFeed.length}
            urgentOverviewParts={urgentOverviewParts}
            canManage={!!managementData?.can_manage}
            onSelectPanel={setActivePanel}
            onOpenKanban={() => navigation.navigate('MissaoKanban')}
          />
        )}

        {activePanel === 'tasks' && (
          <TasksPanel
            isOperationalEventActive={isOperationalEventActive}
            missoesData={orderedMissionFeed}
            urgentMissionCount={urgentMissionFeed.length}
            overdueMissionCount={overdueMissionCount}
            criticalMissionCount={criticalMissionCount}
            currentUserId={currentUserId}
            timelineNow={timelineNow}
            isOffline={isOffline}
            eventoId={eventoAtivo?.id}
            toggleMissionStatus={toggleMissionStatus}
            assumirMissao={assumirMissao}
            assumirTarefaPublica={assumirTarefaPublica}
            iniciarMissao={iniciarMissao}
            finalizarMissao={finalizarMissao}
            desistirMissao={desistirMissao}
            showOfflineReadOnlyAlert={showOfflineReadOnlyAlert}
            visibleCompletedCount={3}
            onSeeMoreCompleted={() => setCompletedMissionsModalVisible(true)}
            hasEventoAtivo={!!eventoAtivo}
            data={data}
            viewMode={tasksViewMode}
          />
        )}

        {activePanel === 'messages' && (
          <MessagesPanel
            isOperationalEventActive={isOperationalEventActive}
            hasMissionNotifications={!!missionNotifications.length}
            visibleMissionNotifications={visibleMissionNotifications}
            orderedMissionNotificationsCount={orderedMissionNotifications.length}
            isOffline={isOffline}
            onMarkRead={(notificationId) => markNotificationRead.mutate(notificationId)}
            onDelete={(notificationId) => {
              if (isOffline) {
                showOfflineReadOnlyAlert();
                return;
              }
              deleteNotification.mutate(notificationId);
            }}
            onSeeMore={() => setMissionMessagesModalVisible(true)}
          />
        )}

        {isManagementPanel && isOperationalEventActive && managementData?.can_manage && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="shield-account-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>{t('missoes.manage.section_title', { area: managementPanelTitle.toUpperCase() })}</Text>
            </View>

            <Card style={styles.summaryCard}>
              <View style={styles.managementHeaderRow}>
                <TouchableOpacity style={styles.miniAction} onPress={() => setActivePanel('overview')}>
                  <Text style={styles.miniActionText}>{t('missoes.manage.back_cta')}</Text>
                </TouchableOpacity>
                <View style={styles.managementMiniTabs}>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-team' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-team')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-team' && styles.managementMiniTabTextActive]}>{t('missoes.overview.entry_team_title')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-messages' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-messages')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-messages' && styles.managementMiniTabTextActive]}>{t('missoes.overview.entry_messages_title')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-missions' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-missions')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-missions' && styles.managementMiniTabTextActive]}>{t('missoes.overview.entry_missions_title')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>

            {!!managementData.equipes.length && (
              <Card style={styles.joinCard}>
                <Text style={styles.joinLabel}>{t('missoes.manage.team_in_management')}</Text>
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
                      ? t('missoes.manage.all_teams')
                      : managementData.equipes.find((equipe) => equipe.id === selectedManagerEquipeId)?.nome ?? t('missoes.manage.select_team')}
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
                        <Text style={styles.autocompleteOptionTitle}>{t('missoes.manage.all_teams')}</Text>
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

            {activePanel === 'manage-team' && selectedManagerEquipeId !== 0 && <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>{t('missoes.manage.assignments_title')}</Text>
              <Input
                label={t('missoes.manage.server_label')}
                value={participantSearch}
                onChangeText={(value) => {
                  setParticipantSearch(value);
                  if (selectedParticipantId) {
                    setSelectedParticipantId(null);
                  }
                }}
                placeholder={t('missoes.manage.participant_search_placeholder')}
                autoCapitalize="words"
                autoCorrect={false}
              />
              {!!selectedParticipant && (
                <View style={styles.selectedParticipantCard}>
                  <View style={styles.selectedParticipantContent}>
                    <Text style={styles.managerRowTitle}>{selectedParticipant.nome}</Text>
                    <Text style={styles.managerRowMeta}>
                      {selectedParticipant.funcao || t('missoes.manage.no_role')}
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
                        {participant.funcao || t('missoes.manage.no_role')}
                        {participant.equipe_nome ? ` • ${participant.equipe_nome}` : ''}
                        {participant.turno_nome ? ` • ${participant.turno_nome}` : ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {participantSearch.trim().length > 0 && !filteredParticipants.length && !selectedParticipant && (
                <Text style={styles.autocompleteEmpty}>{t('missoes.manage.no_server_found')}</Text>
              )}
              {!!managementData.turnos.length && (
                <>
                  <Text style={styles.joinLabel}>{t('missoes.manage.shift_label')}</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    activeOpacity={0.8}
                    onPress={() => setManagerTurnoDropdownOpen((open) => !open)}
                  >
                    <Text style={[
                      styles.dropdownTriggerText,
                      !selectedManagerTurno && styles.dropdownTriggerPlaceholder,
                    ]}>
                      {selectedManagerTurno?.nome ?? t('missoes.manage.no_shift')}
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
                        <Text style={styles.autocompleteOptionTitle}>{t('missoes.manage.no_shift')}</Text>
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
                label={t('missoes.manage.save_assignment_cta')}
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
              <Text style={styles.joinLabel}>{t('missoes.manage.team_members_title')}</Text>
              {!managementData.alocacoes.length && (
                <Text style={styles.autocompleteEmpty}>{t('missoes.manage.no_members_allocated')}</Text>
              )}
              {!!managementData.alocacoes.length && managementData.alocacoes.map((allocation) => (
                <View key={allocation.usuario_id} style={styles.managerRow}>
                  <View style={styles.managerRowContent}>
                    <Text style={styles.managerRowTitle}>{allocation.nome}</Text>
                    <Text style={styles.managerRowMeta}>{allocation.turno || t('missoes.manage.no_shift')}</Text>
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
                          t('missoes.manage.remove_member_title'),
                          t('missoes.manage.remove_member_confirm', { name: allocation.nome }),
                          [
                            { text: t('missoes.card.cancel_cta'), style: 'cancel' },
                            {
                              text: t('missoes.manage.remove_cta'),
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

            {activePanel === 'manage-missions' && (
            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>{editingMissionId ? t('missoes.manage.edit_mission_title') : t('missoes.manage.new_mission_title')}</Text>
              <Input label={t('missoes.manage.mission_title_label')} value={managerMissionTitle} onChangeText={setManagerMissionTitle} />
              <Input label={t('missoes.manage.mission_description_label')} value={managerMissionDescription} onChangeText={setManagerMissionDescription} multiline numberOfLines={3} />
              {editingMissionId !== null && (
                <Text style={styles.requestStatusText}>
                  {t('missoes.manage.edit_mission_hint')}
                </Text>
              )}
              <View style={styles.choiceList}>
                {(['AVULSA', 'DIARIA'] as const).map((mode) => (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => {
                      if (editingMissionId !== null) return;
                      setManagerMissionMode(mode);
                      // Toggle de pool só é exibido em AVULSA -- limpa ao sair
                      // desse modo pra não deixar publico_pool=true "escondido"
                      // indo junto no payload de uma missão recorrente.
                      if (mode !== 'AVULSA') {
                        setManagerMissionPublicoPool(false);
                        setManagerMissionPublicoTipo('qualquer');
                        setManagerMissionVagasTotal('');
                      }
                    }}
                    style={[styles.choiceChip, managerMissionMode === mode && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMissionMode === mode && styles.choiceChipTextActive]}>
                      {mode === 'AVULSA' ? t('missoes.manage.mode_single') : t('missoes.manage.mode_recurring')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {managerMissionMode === 'AVULSA' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>{t('missoes.manage.start_optional_label')}</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      activeOpacity={0.8}
                      onPress={() => openMissionDateTimePicker('start')}
                    >
                      <Text style={[
                        styles.dropdownTriggerText,
                        !managerMissionStartAt && styles.dropdownTriggerPlaceholder,
                      ]}>
                        {formatDateTimeLabel(managerMissionStartAt, t('missoes.manage.select_date_time'))}
                      </Text>
                      <MaterialCommunityIcons name="calendar-clock-outline" size={18} color={colors.text.muted} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>{t('missoes.manage.deadline_optional_label')}</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      activeOpacity={0.8}
                      onPress={() => openMissionDateTimePicker('deadline')}
                    >
                      <Text style={[
                        styles.dropdownTriggerText,
                        !managerMissionDeadlineAt && styles.dropdownTriggerPlaceholder,
                      ]}>
                        {formatDateTimeLabel(managerMissionDeadlineAt, t('missoes.manage.select_date_time'))}
                      </Text>
                      <MaterialCommunityIcons name="calendar-clock-outline" size={18} color={colors.text.muted} />
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Input
                    label={t('missoes.manage.recurrence_start_date_label')}
                    value={managerMissionRecurringStartDate}
                    onChangeText={setManagerMissionRecurringStartDate}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label={t('missoes.manage.recurrence_end_date_label')}
                    value={managerMissionRecurringEndDate}
                    onChangeText={setManagerMissionRecurringEndDate}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label={t('missoes.manage.recurrence_start_time_label')}
                    value={managerMissionRecurringStartTime}
                    onChangeText={setManagerMissionRecurringStartTime}
                    placeholder="08:00"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label={t('missoes.manage.recurrence_deadline_time_label')}
                    value={managerMissionRecurringDeadlineTime}
                    onChangeText={setManagerMissionRecurringDeadlineTime}
                    placeholder="12:00"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </>
              )}
              {managerMissionMode === 'AVULSA' && editingMissionId === null && (
                <>
                  <Text style={[styles.fieldLabel, { marginTop: 12 }]}>{t('missoes.manage.publico_pool_label')}</Text>
                  <View style={styles.choiceList}>
                    <TouchableOpacity
                      onPress={() => setManagerMissionPublicoPool((current) => !current)}
                      style={[styles.choiceChip, managerMissionPublicoPool && styles.choiceChipActive]}
                    >
                      <Text style={[styles.choiceChipText, managerMissionPublicoPool && styles.choiceChipTextActive]}>
                        {t('missoes.manage.publico_pool_toggle')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {managerMissionPublicoPool && (
                    <>
                      <Text style={[styles.fieldLabel, { marginTop: 12 }]}>{t('missoes.manage.publico_tipo_label')}</Text>
                      <View style={styles.choiceList}>
                        {(['qualquer', 'servidor', 'participante'] as const).map((tipo) => (
                          <TouchableOpacity
                            key={tipo}
                            onPress={() => setManagerMissionPublicoTipo(tipo)}
                            style={[styles.choiceChip, managerMissionPublicoTipo === tipo && styles.choiceChipActive]}
                          >
                            <Text style={[styles.choiceChipText, managerMissionPublicoTipo === tipo && styles.choiceChipTextActive]}>
                              {tipo === 'qualquer'
                                ? t('missoes.manage.publico_tipo_qualquer')
                                : tipo === 'servidor'
                                  ? t('missoes.manage.publico_tipo_servidor')
                                  : t('missoes.manage.publico_tipo_participante')}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <Input
                        label={t('missoes.manage.vagas_total_label')}
                        value={managerMissionVagasTotal}
                        onChangeText={(value) => setManagerMissionVagasTotal(value.replace(/[^0-9]/g, ''))}
                        keyboardType="number-pad"
                        placeholder="1"
                      />
                    </>
                  )}
                </>
              )}
              {!managerMissionPublicoPool && (
                <View style={styles.choiceList}>
                  <TouchableOpacity
                    onPress={() => setManagerMissionTargetUsuarioIds([])}
                    style={[styles.choiceChip, managerMissionTargetUsuarioIds.length === 0 && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMissionTargetUsuarioIds.length === 0 && styles.choiceChipTextActive]}>
                      {t('missoes.manage.whole_team')}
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
              )}
              <>
                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>{t('missoes.manage.completion_label')}</Text>
                <View style={styles.choiceList}>
                  {(['TODOS', 'QUALQUER'] as const).map((type) => (
                    <TouchableOpacity
                      key={type}
                      onPress={() => setManagerMissionType(type)}
                      style={[styles.choiceChip, managerMissionType === type && styles.choiceChipActive]}
                    >
                      <Text style={[styles.choiceChipText, managerMissionType === type && styles.choiceChipTextActive]}>
                        {type === 'TODOS' ? t('missoes.manage.completion_all_members') : t('missoes.manage.completion_any_member')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
              <Button
                label={editingMissionId !== null ? t('missoes.manage.save_edit_cta') : t('missoes.manage.create_mission_cta')}
                onPress={() => {
                  if (!eventoAtivo?.id || selectedManagerEquipeId === null || !managerMissionTitle.trim()) return;
                  // Toggle de pool só é válido em AVULSA -- recalcula aqui em
                  // vez de confiar só no reset do chip de modo, pra nunca
                  // mandar publico_pool junto com recorrente_diaria.
                  const isPoolMission = managerMissionMode === 'AVULSA' && managerMissionPublicoPool;
                  if (isPoolMission && (!managerMissionVagasTotal.trim() || parseInt(managerMissionVagasTotal, 10) <= 0)) return;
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
                    usuario_ids: (!isPoolMission && managerMissionTargetUsuarioIds.length) ? managerMissionTargetUsuarioIds : undefined,
                    tipo_conclusao: managerMissionType,
                    timezone: currentUser?.timezone,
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
                    publico_pool: isPoolMission ? 1 : undefined,
                    publico_tipo: isPoolMission && managerMissionPublicoTipo !== 'qualquer'
                      ? managerMissionPublicoTipo
                      : undefined,
                    vagas_total: isPoolMission
                      ? parseInt(managerMissionVagasTotal, 10)
                      : undefined,
                  }, {
                    onSuccess: () => {
                      resetManagerMissionForm();
                    },
                  });
                }}
                disabled={
                  isOffline
                  || selectedManagerEquipeId === null
                  || !managerMissionTitle.trim()
                  || managementAction.isPending
                  || (managerMissionMode === 'AVULSA' && managerMissionPublicoPool
                    && (!managerMissionVagasTotal.trim() || parseInt(managerMissionVagasTotal, 10) <= 0))
                }
              />
              {editingMissionId !== null && (
                <TouchableOpacity onPress={resetManagerMissionForm} style={styles.miniAction}>
                  <Text style={styles.miniActionText}>{t('missoes.manage.cancel_edit_cta')}</Text>
                </TouchableOpacity>
              )}
              <Text style={styles.joinLabel}>{t('missoes.manage.kanban.title')}</Text>
              {!managedMissionFeed.length && (
                <Text style={styles.autocompleteEmpty}>{t('missoes.manage.no_missions_created')}</Text>
              )}
              {!!managedMissionFeed.length && (
                <ScrollView
                  horizontal
                  style={[styles.kanbanBoard, styles.managedKanbanBoardHeight]}
                  contentContainerStyle={styles.kanbanBoardContent}
                  showsHorizontalScrollIndicator={false}
                >
                  {groupedManagedMissions.map((group) => (
                    <View key={group.key} style={[styles.kanbanColumn, styles.tasksKanbanColumnWidth]}>
                      <View style={styles.kanbanColumnHeader}>
                        <Text style={styles.kanbanColumnTitle}>{t(group.titleKey)}</Text>
                        <Text style={styles.kanbanColumnCount}>{group.missions.length}</Text>
                      </View>
                      <ScrollView style={styles.kanbanColumnScroll} contentContainerStyle={styles.kanbanColumnList}>
                        {group.missions.length === 0 ? (
                          <View style={styles.kanbanColumnEmpty}>
                            <Text style={styles.kanbanColumnEmptyText}>{t('missoes.kanban.column_empty')}</Text>
                          </View>
                        ) : (
                          group.missions.map((missao) => (
                            <ManagedMissionCard
                              key={missao.id}
                              missao={missao}
                              expanded={expandedManagedMissionIds.includes(missao.id)}
                              onToggleExpanded={() => toggleManagedMissionExpanded(missao.id)}
                              onEdit={() => startEditingMission(missao)}
                              onViewDetails={() => navigation.navigate('MissaoDetail', { missaoId: missao.id, managementMode: true })}
                              onToggleStatus={() => {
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
                              onDelete={() => {
                                if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                                if (isOffline) {
                                  showOfflineReadOnlyAlert();
                                  return;
                                }
                                Alert.alert(
                                  t('missoes.manage.remove_mission_title'),
                                  t('missoes.manage.remove_mission_confirm', { title: missao.titulo }),
                                  [
                                    { text: t('missoes.card.cancel_cta'), style: 'cancel' },
                                    {
                                      text: t('missoes.manage.remove_cta'),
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
                              onRemoveMember={(usuarioId, nome) => {
                                if (isOffline) {
                                  showOfflineReadOnlyAlert();
                                  return;
                                }
                                setRemoveMemberTarget({ missaoId: missao.id, usuarioId, nome });
                              }}
                              onReassignMember={(usuarioId, nome) => {
                                if (isOffline) {
                                  showOfflineReadOnlyAlert();
                                  return;
                                }
                                setReassignTarget({ missaoId: missao.id, fromUsuarioId: usuarioId, fromNome: nome });
                              }}
                            />
                          ))
                        )}
                      </ScrollView>
                    </View>
                  ))}
                </ScrollView>
              )}
              {!!managementData.recorrencias.length && (
                <>
                  <Text style={styles.joinLabel}>{t('missoes.manage.daily_recurrences_title')}</Text>
                  {managementData.recorrencias.map((recorrencia) => (
                    <View key={recorrencia.id} style={styles.managerBlock}>
                      <Text style={styles.managerRowTitle}>{recorrencia.titulo}</Text>
                      <Text style={styles.managerRowMeta}>
                        {recorrencia.equipe_nome} · {recorrencia.inicio_hora.slice(0, 5)}
                        {recorrencia.prazo_hora ? ` → ${recorrencia.prazo_hora.slice(0, 5)}` : ''}
                      </Text>
                      <Text style={styles.managerRowMeta}>
                        {formatMissionDate(recorrencia.data_inicio, {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                        {recorrencia.data_fim ? ` ${t('missoes.manage.until')} ${formatMissionDate(recorrencia.data_fim, {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}` : ''}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                          if (isOffline) {
                            showOfflineReadOnlyAlert();
                            return;
                          }
                          Alert.alert(
                            t('missoes.manage.remove_recurrence_title'),
                            t('missoes.manage.remove_recurrence_confirm', { title: recorrencia.titulo }),
                            [
                              { text: t('missoes.card.cancel_cta'), style: 'cancel' },
                              {
                                text: t('missoes.manage.remove_cta'),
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
                        <Text style={styles.miniActionText}>{t('missoes.manage.remove_recurrence_cta')}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </>
              )}
            </Card>
            )}

            {activePanel === 'manage-messages' && (
            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>{t('missoes.manage.team_message_title')}</Text>
              <Input label={t('missoes.manage.title_label')} value={managerMessageTitle} onChangeText={setManagerMessageTitle} />
              <Input label={t('missoes.manage.message_label')} value={managerMessageBody} onChangeText={setManagerMessageBody} multiline numberOfLines={4} />
              <Text style={styles.fieldLabel}>{t('missoes.manage.to_label')}</Text>
              <View style={styles.choiceList}>
                <TouchableOpacity
                  onPress={() => setManagerMessageTargetUsuarioId(null)}
                  style={[styles.choiceChip, managerMessageTargetUsuarioId === null && styles.choiceChipActive]}
                >
                  <Text style={[styles.choiceChipText, managerMessageTargetUsuarioId === null && styles.choiceChipTextActive]}>
                    {t('missoes.manage.whole_team')}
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
                label={t('missoes.manage.send_message_cta')}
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
                    {t('missoes.manage.message_to', { target: mensagem.usuario_nome ?? mensagem.equipe_nome })}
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
                    <Text style={styles.miniActionText}>{t('missoes.manage.delete_cta')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </Card>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={missionMessagesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMissionMessagesModalVisible(false)}
      >
        <Pressable style={styles.dtpOverlay} onPress={() => setMissionMessagesModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.messages.section_title')}</Text>
              <TouchableOpacity onPress={() => setMissionMessagesModalVisible(false)} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalScrollContent}>
              {pagedMissionNotifications.map((notification) => (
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
                  onDelete={(notificationId) => {
                    if (isOffline) {
                      showOfflineReadOnlyAlert();
                      return;
                    }
                    deleteNotification.mutate(notificationId);
                  }}
                />
              ))}
            </ScrollView>
            {orderedMissionNotifications.length > MISSION_MESSAGES_PAGE_SIZE && (
              <View style={styles.paginationRow}>
                <TouchableOpacity
                  style={[styles.paginationButton, missionMessagesPage === 0 && styles.paginationButtonDisabled]}
                  disabled={missionMessagesPage === 0}
                  onPress={() => setMissionMessagesPage((page) => Math.max(0, page - 1))}
                >
                  <Text style={styles.paginationButtonText}>{t('missoes.manage.previous_page_cta')}</Text>
                </TouchableOpacity>
                <Text style={styles.paginationLabel}>
                  {t('missoes.manage.page_indicator', { page: missionMessagesPage + 1, total: missionMessagesTotalPages })}
                </Text>
                <TouchableOpacity
                  style={[styles.paginationButton, missionMessagesPage >= missionMessagesTotalPages - 1 && styles.paginationButtonDisabled]}
                  disabled={missionMessagesPage >= missionMessagesTotalPages - 1}
                  onPress={() => setMissionMessagesPage((page) => Math.min(missionMessagesTotalPages - 1, page + 1))}
                >
                  <Text style={styles.paginationButtonText}>{t('missoes.manage.next_page_cta')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={completedMissionsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCompletedMissionsModalVisible(false)}
      >
        <Pressable style={styles.dtpOverlay} onPress={() => setCompletedMissionsModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.manage.completed_missions_title')}</Text>
              <TouchableOpacity onPress={() => setCompletedMissionsModalVisible(false)} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalScrollContent}>
              {pagedCompletedMissionFeed.map((missao) => (
                <MissaoCard
                  key={missao.id}
                  missao={missao}
                  currentUserId={currentUserId}
                  timelineNow={timelineNow}
                  disabled={isOffline || toggleMissionStatus.isPending || assumirMissao.isPending}
                  onToggle={() => {
                    if (isOffline) {
                      showOfflineReadOnlyAlert();
                      return;
                    }
                    toggleMissionStatus.mutate(missao.id);
                  }}
                  onAssumirTarefa={() => {
                    if (isOffline) {
                      showOfflineReadOnlyAlert();
                      return;
                    }
                    assumirMissao.mutate(missao.id);
                  }}
                />
              ))}
            </ScrollView>
            {completedMissionFeed.length > COMPLETED_MISSIONS_PAGE_SIZE && (
              <View style={styles.paginationRow}>
                <TouchableOpacity
                  style={[styles.paginationButton, completedMissionsPage === 0 && styles.paginationButtonDisabled]}
                  disabled={completedMissionsPage === 0}
                  onPress={() => setCompletedMissionsPage((page) => Math.max(0, page - 1))}
                >
                  <Text style={styles.paginationButtonText}>{t('missoes.manage.previous_page_cta')}</Text>
                </TouchableOpacity>
                <Text style={styles.paginationLabel}>
                  {t('missoes.manage.page_indicator', { page: completedMissionsPage + 1, total: completedMissionTotalPages })}
                </Text>
                <TouchableOpacity
                  style={[styles.paginationButton, completedMissionsPage >= completedMissionTotalPages - 1 && styles.paginationButtonDisabled]}
                  disabled={completedMissionsPage >= completedMissionTotalPages - 1}
                  onPress={() => setCompletedMissionsPage((page) => Math.min(completedMissionTotalPages - 1, page + 1))}
                >
                  <Text style={styles.paginationButtonText}>{t('missoes.manage.next_page_cta')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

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
                {missionDatePickerField === 'start' ? t('missoes.manage.start_label') : t('missoes.manage.deadline_label')}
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
                <Text style={[styles.choiceChipText, missionDatePickerMode === 'date' && styles.choiceChipTextActive]}>{t('missoes.manage.date_label')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMissionDatePickerMode('time')}
                style={[styles.choiceChip, missionDatePickerMode === 'time' && styles.choiceChipActive]}
              >
                <Text style={[styles.choiceChipText, missionDatePickerMode === 'time' && styles.choiceChipTextActive]}>{t('missoes.manage.time_label')}</Text>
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
                <Text style={styles.miniActionText}>{t('missoes.manage.apply_cta')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={clearMissionDateTimeValue} style={styles.miniAction}>
                <Text style={styles.miniActionText}>{t('missoes.manage.clear_cta')}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!removeMemberTarget}
        transparent
        animationType="slide"
        onRequestClose={closeRemoveMemberModal}
      >
        <Pressable style={styles.dtpOverlay} onPress={closeRemoveMemberModal}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.manage.remove_member_modal_title')}</Text>
              <TouchableOpacity onPress={closeRemoveMemberModal} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.summaryBody}>
              {t('missoes.manage.remove_member_modal_body', { name: removeMemberTarget?.nome ?? '' })}
            </Text>
            <Input
              placeholder={t('missoes.manage.remove_member_modal_placeholder')}
              value={removeMemberMotivo}
              onChangeText={(value) => {
                setRemoveMemberMotivo(value);
                if (value.trim()) setRemoveMemberValidationError(false);
              }}
              multiline
              numberOfLines={4}
              containerStyle={styles.noteInput}
              error={removeMemberValidationError ? t('missoes.manage.remove_member_motivo_required') : undefined}
            />
            <Button
              label={t('missoes.manage.remove_member_modal_confirm_cta')}
              variant="secondary"
              onPress={confirmRemoveMember}
              disabled={isOffline}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!reassignTarget}
        transparent
        animationType="slide"
        onRequestClose={closeReassignModal}
      >
        <Pressable style={styles.dtpOverlay} onPress={closeReassignModal}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.manage.reassign_modal_title')}</Text>
              <TouchableOpacity onPress={closeReassignModal} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.summaryBody}>
              {t('missoes.manage.reassign_modal_body', { name: reassignTarget?.fromNome ?? '' })}
            </Text>
            <Text style={styles.joinLabel}>{t('missoes.manage.reassign_pick_label')}</Text>
            {!reassignCandidates.length && (
              <Text style={styles.autocompleteEmpty}>{t('missoes.manage.reassign_no_candidates')}</Text>
            )}
            {!!reassignCandidates.length && (
              <ScrollView style={[styles.autocompleteList, { maxHeight: 220 }]} nestedScrollEnabled>
                {reassignCandidates.map((candidate, index) => (
                  <TouchableOpacity
                    key={candidate.usuario_id}
                    onPress={() => {
                      setReassignToUsuarioId(candidate.usuario_id);
                      setReassignPickValidationError(false);
                    }}
                    style={[
                      styles.autocompleteOption,
                      index === 0 && styles.autocompleteOptionFirst,
                      reassignToUsuarioId === candidate.usuario_id && styles.choiceChipActive,
                    ]}
                  >
                    <Text style={styles.autocompleteOptionTitle}>{candidate.nome}</Text>
                    {!!candidate.turno && <Text style={styles.autocompleteOptionMeta}>{candidate.turno}</Text>}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            {reassignPickValidationError && (
              <Text style={styles.errorText}>{t('missoes.manage.reassign_pick_required')}</Text>
            )}
            <Input
              placeholder={t('missoes.manage.reassign_modal_placeholder')}
              value={reassignMotivo}
              onChangeText={(value) => {
                setReassignMotivo(value);
                if (value.trim()) setReassignMotivoValidationError(false);
              }}
              multiline
              numberOfLines={4}
              containerStyle={styles.noteInput}
              error={reassignMotivoValidationError ? t('missoes.manage.reassign_motivo_required') : undefined}
            />
            <Button
              label={t('missoes.manage.reassign_modal_confirm_cta')}
              variant="secondary"
              onPress={confirmReassign}
              disabled={isOffline}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
