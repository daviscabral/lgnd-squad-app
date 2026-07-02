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
import { parseApiDate } from '@/utils/date';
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

const COMPLETED_MISSIONS_PAGE_SIZE = 10;
const MANAGED_MISSIONS_PAGE_SIZE = 10;
const MISSION_MESSAGES_PREVIEW_COUNT = 3;
const MISSION_MESSAGES_PAGE_SIZE = 10;
type MissionPanel =
  | 'overview'
  | 'tasks'
  | 'messages'
  | 'manage-team'
  | 'manage-missions'
  | 'manage-messages';
type MissionUrgencyLevel = 'overdue' | 'critical' | 'warning' | 'normal';

function parseMissionDate(value?: string | null): Date | null {
  return parseApiDate(value);
}

function formatMissionDate(value?: string | null, options?: Intl.DateTimeFormatOptions): string {
  const parsed = parseMissionDate(value);
  if (!parsed) {
    return '';
  }

  const retval = parsed.toLocaleDateString('pt-BR', options ?? {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return retval;
}

function missionCreatedAtTimestamp(missao: Pick<Missao, 'created_at' | 'inicio_at' | 'prazo_at' | 'id'>): number {
  const rawValue = missao.created_at ?? missao.inicio_at ?? missao.prazo_at ?? '';
  const parsed = rawValue ? parseMissionDate(rawValue)?.getTime() ?? Number.NaN : Number.NaN;
  return Number.isNaN(parsed) ? missao.id : parsed;
}

function isMissionCompletedForList(missao: Missao): boolean {
  return missao.status === 'CONCLUIDA' || missao.status_usuario === 'CONCLUIDA';
}

function formatMissionDateTime(value?: string | null): string {
  return formatMissionDate(value);
}

function formatMissionMessageDateTime(value?: string | null): string {
  return formatMissionDate(value);
}

function formatMissionRelativeTime(milliseconds: number): string {
  const totalMinutes = Math.max(1, Math.round(Math.abs(milliseconds) / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${minutes}min`;
}

function formatCountLabel(count: number, singular: string, plural: string): string | null {
  if (count <= 0) return null;
  return `${count} ${count === 1 ? singular : plural}`;
}

function getMissionUrgencyMeta(
  missao: Missao,
  currentUserId: number,
  nowTimestamp: number,
): {
  level: MissionUrgencyLevel;
  label: string | null;
  sortRank: number;
  tone: 'critical' | 'warning' | null;
  isUrgent: boolean;
} {
  const deadlineAt = parseMissionDate(missao.prazo_at);
  const concluded = missao.status_usuario === 'CONCLUIDA' || missao.status === 'CONCLUIDA';
  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const canActOnAnyMission = !isQualquer
    || missao.status === 'ATIVA'
    || missao.executor_usuario_id === currentUserId;

  if (!deadlineAt || concluded || !canActOnAnyMission) {
    return { level: 'normal', label: null, sortRank: 3, tone: null, isUrgent: false };
  }

  const millisecondsLeft = deadlineAt.getTime() - nowTimestamp;
  const deadlineClock = deadlineAt.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (millisecondsLeft < 0) {
    return {
      level: 'overdue',
      label: `Atrasada há ${formatMissionRelativeTime(millisecondsLeft)}`,
      sortRank: 0,
      tone: 'critical',
      isUrgent: true,
    };
  }

  if (millisecondsLeft <= 30 * 60 * 1000) {
    return {
      level: 'critical',
      label: `Vence em ${formatMissionRelativeTime(millisecondsLeft)}`,
      sortRank: 1,
      tone: 'critical',
      isUrgent: true,
    };
  }

  if (millisecondsLeft <= 2 * 60 * 60 * 1000) {
    return {
      level: 'warning',
      label: `Vence hoje às ${deadlineClock}`,
      sortRank: 2,
      tone: 'warning',
      isUrgent: true,
    };
  }

  return { level: 'normal', label: null, sortRank: 3, tone: null, isUrgent: false };
}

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
  const [completedMissionsModalVisible, setCompletedMissionsModalVisible] = useState(false);
  const [completedMissionsPage, setCompletedMissionsPage] = useState(0);
  const [missionMessagesModalVisible, setMissionMessagesModalVisible] = useState(false);
  const [missionMessagesPage, setMissionMessagesPage] = useState(0);
  const [managedMissionsModalVisible, setManagedMissionsModalVisible] = useState(false);
  const [managedMissionsPage, setManagedMissionsPage] = useState(0);
  const [expandedManagedMissionIds, setExpandedManagedMissionIds] = useState<number[]>([]);
  const [activePanel, setActivePanel] = useState<MissionPanel>('overview');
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
    const leftCompleted = isMissionCompletedForList(left);
    const rightCompleted = isMissionCompletedForList(right);
    if (leftCompleted !== rightCompleted) return leftCompleted ? 1 : -1;

    if (!leftCompleted && !rightCompleted) {
      const leftUrgency = getMissionUrgencyMeta(left, currentUserId, timelineNow);
      const rightUrgency = getMissionUrgencyMeta(right, currentUserId, timelineNow);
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
  const incompleteMissionFeed = orderedMissionFeed.filter((missao) => !isMissionCompletedForList(missao));
  const completedMissionFeed = orderedMissionFeed.filter((missao) => isMissionCompletedForList(missao));
  const urgentMissionFeed = incompleteMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow).isUrgent);
  const overdueMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow).level === 'overdue').length;
  const criticalMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow).level === 'critical').length;
  const warningMissionCount = urgentMissionFeed.filter((missao) => getMissionUrgencyMeta(missao, currentUserId, timelineNow).level === 'warning').length;
  const orderedMissionNotifications = [...missionNotifications].sort((left, right) => {
    const leftTimestamp = left.created_at ? new Date(left.created_at).getTime() : Number.NaN;
    const rightTimestamp = right.created_at ? new Date(right.created_at).getTime() : Number.NaN;
    const normalizedLeft = Number.isNaN(leftTimestamp) ? left.id : leftTimestamp;
    const normalizedRight = Number.isNaN(rightTimestamp) ? right.id : rightTimestamp;
    return normalizedRight - normalizedLeft;
  });
  const unreadMissionNotifications = orderedMissionNotifications.filter((notification) => !notification.lido_em);
  const overviewMetrics: Array<{ value: string; label: string; urgent: boolean }> = [
    { value: incompleteMissionFeed.length > 0 ? String(incompleteMissionFeed.length) : 'OK', label: 'Pendentes', urgent: false },
    { value: urgentMissionFeed.length > 0 ? String(urgentMissionFeed.length) : 'OK', label: 'Urgentes', urgent: urgentMissionFeed.length > 0 },
    { value: completedMissionFeed.length > 0 ? String(completedMissionFeed.length) : 'Nenhuma', label: 'Concluídas', urgent: false },
    { value: unreadMissionNotifications.length > 0 ? String(unreadMissionNotifications.length) : 'Nenhuma', label: 'Não lidas', urgent: false },
  ];
  const urgentOverviewParts = [
    formatCountLabel(overdueMissionCount, 'atrasada', 'atrasadas'),
    formatCountLabel(criticalMissionCount, 'vencendo em menos de 30 min', 'vencendo em menos de 30 min'),
    formatCountLabel(warningMissionCount, 'para hoje nas próximas 2 horas', 'para hoje nas próximas 2 horas'),
  ].filter(Boolean) as string[];
  const visibleCompletedMissionFeed = completedMissionFeed.slice(0, 3);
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
  const latestManagedMissions = managedMissionFeed.slice(0, 5);
  const pagedManagedMissionFeed = managedMissionFeed.slice(
    managedMissionsPage * MANAGED_MISSIONS_PAGE_SIZE,
    (managedMissionsPage + 1) * MANAGED_MISSIONS_PAGE_SIZE,
  );
  const managedMissionTotalPages = Math.max(1, Math.ceil(managedMissionFeed.length / MANAGED_MISSIONS_PAGE_SIZE));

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
    setManagedMissionsPage(0);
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
    Alert.alert('Sem internet', 'O app está offline. As missões e mensagens ficam disponíveis apenas para leitura até a conexão voltar.');
  };

  const isManagementPanel = activePanel === 'manage-team' || activePanel === 'manage-missions' || activePanel === 'manage-messages';
  const managementPanelTitle =
    activePanel === 'manage-team'
      ? 'Time'
      : activePanel === 'manage-missions'
        ? 'Missões'
        : 'Mensagem';

  const missionPanels: Array<{ key: MissionPanel; label: string }> = [
    { key: 'overview', label: 'Visão geral' },
    { key: 'tasks', label: `Tarefas${incompleteMissionFeed.length ? ` (${incompleteMissionFeed.length})` : ''}` },
  ];
  if (orderedMissionNotifications.length > 0) {
    missionPanels.push({ key: 'messages', label: `Mensagens${unreadMissionNotifications.length ? ` (${unreadMissionNotifications.length})` : ''}` });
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

        {!isLoading && !!eventoAtivo && !isOperationalEventActive && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons
              name="flag-off-outline"
              size={48}
              color={colors.text.muted}
            />
            <Text style={styles.emptyTitle}>Evento encerrado</Text>
            <Text style={styles.emptyText}>
              As funcionalidades de missão deste evento foram desabilitadas.
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && isOperationalEventActive && data && data.alocacoes.length === 0 && (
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
              <TouchableOpacity
                key={panel.key}
                style={[styles.panelTabChip, activePanel === panel.key && styles.panelTabChipActive]}
                onPress={() => setActivePanel(panel.key)}
              >
                <Text style={[styles.panelTabChipText, activePanel === panel.key && styles.panelTabChipTextActive]}>
                  {panel.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {activePanel === 'overview' && !isLoading && isOperationalEventActive && data?.alocacoes.map((aloc: Alocacao, idx: number) => (
          <AlocacaoCard key={idx} alocacao={aloc} eventoNome={data.evento?.nome} />
        ))}

        {activePanel === 'overview' && !isLoading && !!eventoAtivo && isOperationalEventActive && data && data.alocacoes.length > 0 && (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Resumo da missão</Text>
            <View style={styles.summaryGrid}>
              {overviewMetrics.map((metric) => (
                <View key={metric.label} style={styles.summaryMetric}>
                  <Text style={[styles.summaryMetricValue, metric.urgent && styles.summaryMetricValueUrgent]}>{metric.value}</Text>
                  <Text style={styles.summaryMetricLabel}>{metric.label}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}

        {activePanel === 'overview' && !isLoading && !!eventoAtivo && isOperationalEventActive && data && data.alocacoes.length > 0 && incompleteMissionFeed.length === 0 && (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Sem missões ativas no momento</Text>
            <Text style={styles.summaryBody}>
              Sua equipe não tem nenhuma missão pendente ou em andamento agora.
            </Text>
          </Card>
        )}

        {activePanel === 'overview' && isOperationalEventActive && urgentMissionFeed.length > 0 && (
          <Card style={styles.urgentSummaryCard}>
            <View style={styles.urgentSummaryHeader}>
              <MaterialCommunityIcons name="alert-octagon-outline" size={18} color={colors.status.critical} />
              <Text style={styles.urgentSummaryTitle}>Atenção imediata nas tarefas</Text>
            </View>
            <Text style={styles.urgentSummaryBody}>
              {urgentOverviewParts.join(', ').replace(/,([^,]*)$/, ' e$1')}.
            </Text>
            <TouchableOpacity style={styles.urgentSummaryAction} activeOpacity={0.85} onPress={() => setActivePanel('tasks')}>
              <Text style={styles.urgentSummaryActionText}>Abrir tarefas urgentes</Text>
            </TouchableOpacity>
          </Card>
        )}

        {activePanel === 'overview' && isOperationalEventActive && managementData?.can_manage && (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Gestão</Text>
            <Text style={styles.summaryBody}>
              Escolha a área que deseja administrar para manter esta visão geral mais limpa e focada.
            </Text>
            <View style={styles.managementEntryList}>
              <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => setActivePanel('manage-team')}>
                <View style={styles.managementEntryIcon}>
                  <MaterialCommunityIcons name="account-group-outline" size={18} color={colors.brand.primary} />
                </View>
                <View style={styles.managementEntryContent}>
                  <Text style={styles.managementEntryTitle}>Time</Text>
                  <Text style={styles.managementEntryBody}>Atribuições, membros e turnos da equipe.</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => setActivePanel('manage-messages')}>
                <View style={styles.managementEntryIcon}>
                  <MaterialCommunityIcons name="message-text-outline" size={18} color={colors.brand.primary} />
                </View>
                <View style={styles.managementEntryContent}>
                  <Text style={styles.managementEntryTitle}>Mensagem</Text>
                  <Text style={styles.managementEntryBody}>Envio e remoção de mensagens para equipe ou membros.</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => setActivePanel('manage-missions')}>
                <View style={styles.managementEntryIcon}>
                  <MaterialCommunityIcons name="clipboard-edit-outline" size={18} color={colors.brand.primary} />
                </View>
                <View style={styles.managementEntryContent}>
                  <Text style={styles.managementEntryTitle}>Missões</Text>
                  <Text style={styles.managementEntryBody}>Criar, editar, concluir e remover missões da equipe.</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {activePanel === 'tasks' && isOperationalEventActive && incompleteMissionFeed.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="clipboard-list-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>TAREFAS DA EQUIPE</Text>
            </View>
            {urgentMissionFeed.length > 0 && (
              <Card style={styles.urgentSummaryCard}>
                <View style={styles.urgentSummaryHeader}>
                  <MaterialCommunityIcons name="alarm-light-outline" size={18} color={colors.status.critical} />
                  <Text style={styles.urgentSummaryTitle}>Prioridade agora</Text>
                </View>
                <Text style={styles.urgentSummaryBody}>
                  {overdueMissionCount > 0
                    ? `${overdueMissionCount} tarefa(s) atrasada(s). Resolva primeiro as tarefas destacadas em vermelho.`
                    : `${criticalMissionCount} tarefa(s) vencem em menos de 30 minutos. As mais urgentes foram puxadas para o topo.`}
                </Text>
              </Card>
            )}
            {incompleteMissionFeed.map((m: Missao) => (
              <MissaoCard
                key={m.id}
                missao={m}
                currentUserId={currentUserId}
                timelineNow={timelineNow}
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
            {completedMissionFeed.length > 0 && visibleCompletedMissionFeed.map((m: Missao) => (
              <MissaoCard
                key={m.id}
                missao={m}
                currentUserId={currentUserId}
                timelineNow={timelineNow}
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
            {completedMissionFeed.length > visibleCompletedMissionFeed.length && incompleteMissionFeed.length > 0 && (
              <TouchableOpacity
                style={styles.seeMoreButton}
                activeOpacity={0.8}
                onPress={() => setCompletedMissionsModalVisible(true)}
              >
                <Text style={styles.seeMoreButtonText}>
                  Ver mais concluídas ({completedMissionFeed.length - visibleCompletedMissionFeed.length})
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {activePanel === 'tasks' && isOperationalEventActive && incompleteMissionFeed.length === 0 && !!eventoAtivo && data && data.alocacoes.length > 0 && (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Sem missões ativas no momento</Text>
            <Text style={styles.summaryBody}>
              Sua equipe não tem missões pendentes neste evento.
            </Text>
          </Card>
        )}

        {activePanel === 'messages' && isOperationalEventActive && !!missionNotifications.length && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="bullhorn-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>MENSAGENS DA MISSÃO</Text>
            </View>
            {visibleMissionNotifications.map((notification) => (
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
            {orderedMissionNotifications.length > visibleMissionNotifications.length && (
              <TouchableOpacity
                style={styles.seeMoreButton}
                activeOpacity={0.8}
                onPress={() => setMissionMessagesModalVisible(true)}
              >
                <Text style={styles.seeMoreButtonText}>
                  Ver mais mensagens ({orderedMissionNotifications.length - visibleMissionNotifications.length})
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {activePanel === 'messages' && isOperationalEventActive && !missionNotifications.length && (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Sem mensagens da missão</Text>
            <Text style={styles.summaryBody}>
              Quando a coordenação enviar avisos para sua equipe, eles aparecerão aqui.
            </Text>
          </Card>
        )}

        {isManagementPanel && isOperationalEventActive && managementData?.can_manage && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="shield-account-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>GESTÃO • {managementPanelTitle.toUpperCase()}</Text>
            </View>

            <Card style={styles.summaryCard}>
              <View style={styles.managementHeaderRow}>
                <TouchableOpacity style={styles.miniAction} onPress={() => setActivePanel('overview')}>
                  <Text style={styles.miniActionText}>Voltar</Text>
                </TouchableOpacity>
                <View style={styles.managementMiniTabs}>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-team' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-team')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-team' && styles.managementMiniTabTextActive]}>Time</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-messages' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-messages')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-messages' && styles.managementMiniTabTextActive]}>Mensagem</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.managementMiniTab, activePanel === 'manage-missions' && styles.managementMiniTabActive]}
                    onPress={() => setActivePanel('manage-missions')}
                  >
                    <Text style={[styles.managementMiniTabText, activePanel === 'manage-missions' && styles.managementMiniTabTextActive]}>Missões</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>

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

            {activePanel === 'manage-team' && selectedManagerEquipeId !== 0 && <Card style={styles.joinCard}>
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

            {activePanel === 'manage-missions' && (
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
              <Text style={styles.joinLabel}>Últimas 5 missões criadas</Text>
              {!latestManagedMissions.length && (
                <Text style={styles.autocompleteEmpty}>Nenhuma missão criada nesta equipe.</Text>
              )}
              {latestManagedMissions.map((missao) => (
                <ManagedMissionCard
                  key={missao.id}
                  missao={missao}
                  expanded={expandedManagedMissionIds.includes(missao.id)}
                  onToggleExpanded={() => toggleManagedMissionExpanded(missao.id)}
                  onEdit={() => startEditingMission(missao)}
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
                />
              ))}
              {managedMissionFeed.length > latestManagedMissions.length && (
                <TouchableOpacity
                  style={styles.seeMoreButton}
                  activeOpacity={0.8}
                  onPress={() => setManagedMissionsModalVisible(true)}
                >
                  <Text style={styles.seeMoreButtonText}>
                    Ver mais missões ({managedMissionFeed.length - latestManagedMissions.length})
                  </Text>
                </TouchableOpacity>
              )}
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
                        {formatMissionDate(recorrencia.data_inicio, {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                        {recorrencia.data_fim ? ` até ${formatMissionDate(recorrencia.data_fim, {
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
            )}

            {activePanel === 'manage-messages' && (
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
              <Text style={styles.dtpTitle}>Mensagens da missão</Text>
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
                  <Text style={styles.paginationButtonText}>Anterior</Text>
                </TouchableOpacity>
                <Text style={styles.paginationLabel}>
                  Página {missionMessagesPage + 1} de {missionMessagesTotalPages}
                </Text>
                <TouchableOpacity
                  style={[styles.paginationButton, missionMessagesPage >= missionMessagesTotalPages - 1 && styles.paginationButtonDisabled]}
                  disabled={missionMessagesPage >= missionMessagesTotalPages - 1}
                  onPress={() => setMissionMessagesPage((page) => Math.min(missionMessagesTotalPages - 1, page + 1))}
                >
                  <Text style={styles.paginationButtonText}>Próxima</Text>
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
              <Text style={styles.dtpTitle}>Missões concluídas</Text>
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
                  <Text style={styles.paginationButtonText}>Anterior</Text>
                </TouchableOpacity>
                <Text style={styles.paginationLabel}>
                  Página {completedMissionsPage + 1} de {completedMissionTotalPages}
                </Text>
                <TouchableOpacity
                  style={[styles.paginationButton, completedMissionsPage >= completedMissionTotalPages - 1 && styles.paginationButtonDisabled]}
                  disabled={completedMissionsPage >= completedMissionTotalPages - 1}
                  onPress={() => setCompletedMissionsPage((page) => Math.min(completedMissionTotalPages - 1, page + 1))}
                >
                  <Text style={styles.paginationButtonText}>Próxima</Text>
                </TouchableOpacity>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={managedMissionsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManagedMissionsModalVisible(false)}
      >
        <Pressable style={styles.dtpOverlay} onPress={() => setManagedMissionsModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>Todas as missões</Text>
              <TouchableOpacity onPress={() => setManagedMissionsModalVisible(false)} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalScrollContent}>
              {pagedManagedMissionFeed.map((missao) => (
                <ManagedMissionCard
                  key={missao.id}
                  missao={missao}
                  expanded={expandedManagedMissionIds.includes(missao.id)}
                  onToggleExpanded={() => toggleManagedMissionExpanded(missao.id)}
                  onEdit={() => startEditingMission(missao)}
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
                />
              ))}
            </ScrollView>
            {managedMissionFeed.length > MANAGED_MISSIONS_PAGE_SIZE && (
              <View style={styles.paginationRow}>
                <TouchableOpacity
                  style={[styles.paginationButton, managedMissionsPage === 0 && styles.paginationButtonDisabled]}
                  disabled={managedMissionsPage === 0}
                  onPress={() => setManagedMissionsPage((page) => Math.max(0, page - 1))}
                >
                  <Text style={styles.paginationButtonText}>Anterior</Text>
                </TouchableOpacity>
                <Text style={styles.paginationLabel}>
                  Página {managedMissionsPage + 1} de {managedMissionTotalPages}
                </Text>
                <TouchableOpacity
                  style={[styles.paginationButton, managedMissionsPage >= managedMissionTotalPages - 1 && styles.paginationButtonDisabled]}
                  disabled={managedMissionsPage >= managedMissionTotalPages - 1}
                  onPress={() => setManagedMissionsPage((page) => Math.min(managedMissionTotalPages - 1, page + 1))}
                >
                  <Text style={styles.paginationButtonText}>Próxima</Text>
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
  const sentAtLabel = formatMissionMessageDateTime(notification.created_at);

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
        {!!sentAtLabel && (
          <Text style={styles.notifTimestamp}>
            Enviada em {sentAtLabel}
          </Text>
        )}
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
  timelineNow,
}: {
  missao: Missao;
  currentUserId: number;
  onToggle: () => void;
  onAssumirTarefa: () => void;
  disabled?: boolean;
  timelineNow?: number;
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
  const deadlineAt = React.useMemo(
    () => parseMissionDate(missao.prazo_at),
    [missao.prazo_at],
  );
  const urgencyMeta = getMissionUrgencyMeta(missao, currentUserId, timelineNow ?? Date.now());
  const vencida = deadlineAt
    ? deadlineAt.getTime() <= (timelineNow ?? Date.now())
    : missao.vencida;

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
      urgencyMeta.level === 'warning' && styles.cardUrgencyWarning,
      (urgencyMeta.level === 'critical' || urgencyMeta.level === 'overdue') && styles.cardUrgencyCritical,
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
                  Prazo: {formatMissionDate(missao.prazo_at)}
                </Text>
              </View>
            )}

            {!!urgencyMeta.label && (
              <View style={[
                styles.urgencyPill,
                urgencyMeta.tone === 'critical' ? styles.urgencyPillCritical : styles.urgencyPillWarning,
              ]}>
                <MaterialCommunityIcons
                  name={urgencyMeta.level === 'overdue' ? 'alert-circle-outline' : 'clock-fast'}
                  size={12}
                  color={urgencyMeta.tone === 'critical' ? colors.status.critical : colors.brand.accent}
                />
                <Text style={[
                  styles.urgencyPillText,
                  urgencyMeta.tone === 'critical' ? styles.urgencyPillTextCritical : styles.urgencyPillTextWarning,
                ]}>
                  {urgencyMeta.label}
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

function ManagedMissionCard({
  missao,
  expanded,
  onToggleExpanded,
  onEdit,
  onToggleStatus,
  onDelete,
}: {
  missao: MissionManagementState['missoes'][number];
  expanded: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  const membrosConcluidos = missao.membros.filter((membro) => membro.status_membro === 'CONCLUIDA');
  const membrosPendentes = missao.membros.filter((membro) => membro.status_membro !== 'CONCLUIDA');
  const targetNames = missao.usuario_nomes?.length
    ? missao.usuario_nomes
    : (missao.usuario_id ? [`#${missao.usuario_id}`] : []);
  const podeConcluirDireto = missao.tipo_conclusao !== 'TODOS' || missao.status === 'CONCLUIDA';
  const createdAtLabel = formatMissionDateTime(missao.created_at);

  return (
    <View style={styles.managerBlock}>
      <TouchableOpacity activeOpacity={0.8} onPress={onToggleExpanded} style={styles.managerBlockHeader}>
        <View style={styles.managerBlockTitleWrap}>
          <Text style={styles.managerRowTitle}>{missao.titulo}</Text>
          {!!createdAtLabel && <Text style={styles.managerRowMeta}>Criada em {createdAtLabel}</Text>}
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.text.muted}
        />
      </TouchableOpacity>
      {!!missao.descricao && <Text style={styles.managerRowMeta}>{missao.descricao}</Text>}
      {!!targetNames.length && (
        <Text style={styles.managerRowMeta}>Para: {targetNames.join(', ')}</Text>
      )}
      {!!missao.inicio_at && (
        <Text style={styles.managerRowMeta}>Início: {formatMissionDateTime(missao.inicio_at)}</Text>
      )}
      {!!missao.prazo_at && (
        <Text style={styles.managerRowMeta}>Prazo: {formatMissionDateTime(missao.prazo_at)}</Text>
      )}
      <View style={styles.managerMissionStatusRow}>
        <View style={[styles.statusBadge, missao.status === 'CONCLUIDA' ? styles.statusDone : styles.statusAtiva]}>
          <Text style={styles.statusText}>{missao.status === 'CONCLUIDA' ? 'CONCLUÍDA' : 'ATIVA'}</Text>
        </View>
        <Text style={styles.managerMissionSummary}>
          {membrosConcluidos.length}/{missao.membros.length} concluíram
        </Text>
      </View>
      {expanded && (
        <View style={styles.managerMemberLists}>
          {!!membrosConcluidos.length && (
            <View style={styles.managerMemberGroup}>
              <Text style={styles.managerMemberGroupTitle}>Concluíram</Text>
              {membrosConcluidos.map((membro) => (
                <View key={`done-${missao.id}-${membro.usuario_id}`} style={styles.membroRow}>
                  <MaterialCommunityIcons name="check-circle" size={13} color={colors.status.active} />
                  <Text style={styles.membroNome}>{membro.nome}</Text>
                </View>
              ))}
            </View>
          )}
          {!!membrosPendentes.length && (
            <View style={styles.managerMemberGroup}>
              <Text style={styles.managerMemberGroupTitle}>Ainda não concluíram</Text>
              {membrosPendentes.map((membro) => (
                <View key={`pending-${missao.id}-${membro.usuario_id}`} style={styles.membroRow}>
                  <MaterialCommunityIcons
                    name={membro.status_membro === 'EM_ANDAMENTO' ? 'progress-check' : 'circle-outline'}
                    size={13}
                    color={membro.status_membro === 'EM_ANDAMENTO' ? colors.brand.accent : colors.text.muted}
                  />
                  <Text style={styles.membroNome}>{membro.nome}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
      <View style={styles.choiceList}>
        <TouchableOpacity onPress={onEdit} style={styles.miniAction}>
          <Text style={styles.miniActionText}>Editar</Text>
        </TouchableOpacity>
        {podeConcluirDireto && (
          <TouchableOpacity onPress={onToggleStatus} style={styles.miniAction}>
            <Text style={styles.miniActionText}>{missao.status === 'CONCLUIDA' ? 'Reativar' : 'Concluir'}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={onDelete} style={styles.miniAction}>
          <Text style={styles.miniActionText}>Remover</Text>
        </TouchableOpacity>
      </View>
    </View>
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
  isMissaoEvent,
  requiresCandidatura,
  candidaturaStatus,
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
  isMissaoEvent?: boolean;
  requiresCandidatura?: boolean;
  candidaturaStatus?: string | null;
  onEquipeSelect: (id: number | null) => void;
  onTurnoSelect: (id: number | null) => void;
  onObservacoesChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const hasPendingRequest = request?.status === 'PENDENTE';
  const candidaturaAprovada = candidaturaStatus === 'aprovado';
  const blockedByCandidatura = isMissaoEvent && requiresCandidatura && !candidaturaAprovada;

  return (
    <Card style={styles.joinCard}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="account-plus-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.sectionTitle}>INGRESSO NA MISSÃO</Text>
      </View>

      {blockedByCandidatura && (
        <View style={styles.requestStatusBox}>
          <Text style={styles.requestStatusTitle}>
            {candidaturaStatus === null
              ? 'Candidatura necessária'
              : 'Candidatura em análise'}
          </Text>
          <Text style={styles.requestStatusText}>
            {candidaturaStatus === null
              ? 'Para solicitar ingresso nesta missão, você precisa enviar sua candidatura na aba Prontidão.'
              : 'Sua candidatura ainda não foi aprovada. O ingresso será liberado após a aprovação pela coordenação.'}
          </Text>
        </View>
      )}

      {!blockedByCandidatura && request && (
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

      {!blockedByCandidatura && (
        <>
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
        </>
      )}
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
  panelTabsRow: {
    gap: spacing.sm,
  },
  panelTabChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  panelTabChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  panelTabChipText: {
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 13,
  },
  panelTabChipTextActive: {
    color: colors.text.primary,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text.primary,
  },
  summaryBody: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  summaryMetric: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 4,
  },
  summaryMetricValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text.primary,
  },
  summaryMetricValueUrgent: {
    color: colors.status.critical,
  },
  summaryMetricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  urgentSummaryCard: {
    gap: spacing.sm,
    borderColor: 'rgba(255, 68, 68, 0.35)',
    backgroundColor: 'rgba(255, 68, 68, 0.10)',
  },
  urgentSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  urgentSummaryTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: colors.text.primary,
  },
  urgentSummaryBody: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  urgentSummaryAction: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: 'rgba(200,16,46,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(200,16,46,0.35)',
  },
  urgentSummaryActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text.primary,
    letterSpacing: 0.4,
  },
  managementEntryList: {
    gap: spacing.sm,
  },
  managementEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  managementEntryIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(200,16,46,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(200,16,46,0.24)',
  },
  managementEntryContent: {
    flex: 1,
    gap: 2,
  },
  managementEntryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text.primary,
  },
  managementEntryBody: {
    fontSize: 12,
    color: colors.text.secondary,
    lineHeight: 17,
  },
  managementHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  managementMiniTabs: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  managementMiniTab: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  managementMiniTabActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  managementMiniTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  managementMiniTabTextActive: {
    color: colors.text.primary,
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
  managerBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  managerBlockTitleWrap: {
    flex: 1,
    gap: 2,
  },
  managerMissionStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  managerMissionSummary: {
    fontSize: 12,
    color: colors.text.muted,
  },
  managerMemberLists: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  managerMemberGroup: {
    gap: spacing.xs,
  },
  managerMemberGroupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  seeMoreButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  seeMoreButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  dtpOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    maxHeight: '85%',
  },
  modalScrollContent: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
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
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  paginationButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    backgroundColor: colors.background.surface,
  },
  paginationButtonDisabled: {
    opacity: 0.45,
  },
  paginationButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  paginationLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    color: colors.text.muted,
  },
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
  urgencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginLeft: 26,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  urgencyPillCritical: {
    backgroundColor: 'rgba(255, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 68, 68, 0.28)',
  },
  urgencyPillWarning: {
    backgroundColor: 'rgba(245, 166, 35, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 166, 35, 0.28)',
  },
  urgencyPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  urgencyPillTextCritical: {
    color: colors.status.critical,
  },
  urgencyPillTextWarning: {
    color: colors.brand.accent,
  },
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
  notifTimestamp: {
    fontSize: 12,
    color: colors.text.muted,
  },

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
