import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useActiveEvento } from '@/hooks/useActiveEvento';
import { meService, Missao, AlocacoesResponse, MissionJoinState, MissionNotification } from '@/services/me.service';
import { checkinService } from '@/services/checkin.service';
import { useEventoStore } from '@/store/evento.store';

export interface OperationalAlert {
  id: string;
  icon: string;
  iconColor: string;
  title: string;
  body: string;
  tag: string;
  tagColor: string;
}

export interface CheckinAvailability {
  canRegisterIn: boolean;
  canRegisterOut: boolean;
  blockingReason: string | null;
  warning: string | null;
}

interface UseOperationalContextOptions {
  withCheckinState?: boolean;
  withMissions?: boolean;
  withAllocations?: boolean;
  withMissionJoin?: boolean;
  withNotifications?: boolean;
}

function buildOperationalAlerts(
  fase: string | undefined,
  eventoNome: string | undefined,
  missoes: Missao[],
): OperationalAlert[] {
  const alerts: OperationalAlert[] = [];

  if (fase === 'em_andamento') {
    alerts.push({
      id: 'fase_andamento',
      icon: 'flag-checkered',
      iconColor: '#00C851',
      title: 'Missão em andamento',
      body: eventoNome ?? 'Evento ativo',
      tag: 'EVENTO',
      tagColor: '#00C851',
    });
  } else if (fase === 'encerrado') {
    alerts.push({
      id: 'fase_encerrado',
      icon: 'flag-off',
      iconColor: '#6C757D',
      title: 'Missão encerrada',
      body: eventoNome ?? 'Evento encerrado',
      tag: 'EVENTO',
      tagColor: '#6C757D',
    });
  } else if (fase === 'pre_evento') {
    alerts.push({
      id: 'fase_pre',
      icon: 'clock-outline',
      iconColor: '#F5A623',
      title: 'Aguardando início',
      body: eventoNome ? `${eventoNome} ainda não começou.` : 'Nenhuma missão ativa.',
      tag: 'EVENTO',
      tagColor: '#F5A623',
    });
  }

  missoes
    .filter((missao) => missao.status === 'ATIVA' && missao.status_usuario !== 'CONCLUIDA')
    .forEach((missao) => {
      alerts.push({
        id: `missao_${missao.id}`,
        icon: 'clipboard-alert-outline',
        iconColor: '#C8102E',
        title: missao.titulo,
        body: `Equipe: ${missao.equipe_nome}`,
        tag: 'TAREFA',
        tagColor: '#C8102E',
      });
    });

  return alerts;
}

function resolveCheckinAvailability(
  fase: string | undefined,
  estado: 'IN' | 'OUT' | null,
  isLoadingEvento: boolean,
  isLoadingEstado: boolean,
  hasEventoAtivo: boolean,
  hasEstadoError: boolean,
): CheckinAvailability {
  if (isLoadingEvento || isLoadingEstado) {
    return {
      canRegisterIn: false,
      canRegisterOut: false,
      blockingReason: 'Verificando sua situação operacional no evento.',
      warning: null,
    };
  }

  if (!hasEventoAtivo) {
    return {
      canRegisterIn: false,
      canRegisterOut: false,
      blockingReason: 'Você precisa estar vinculado a um evento ativo para usar o check-in.',
      warning: null,
    };
  }

  if (fase === 'encerrado') {
    return {
      canRegisterIn: false,
      canRegisterOut: false,
      blockingReason: 'Este evento foi encerrado. O check-in não está mais disponível.',
      warning: null,
    };
  }

  if (hasEstadoError || estado === null) {
    return {
      canRegisterIn: true,
      canRegisterOut: true,
      blockingReason: null,
      warning: 'Não foi possível confirmar sua situação atual. Você ainda pode tentar registrar e o backend validará o estado correto.',
    };
  }

  return {
    canRegisterIn: estado !== 'IN',
    canRegisterOut: estado !== 'OUT',
    blockingReason: null,
    warning: null,
  };
}

export function useOperationalContext(options: UseOperationalContextOptions = {}) {
  const {
    withCheckinState = false,
    withMissions = false,
    withAllocations = false,
    withMissionJoin = false,
    withNotifications = false,
  } = options;
  const { eventoAtivo, eventosDisponiveis, isLoadingEvento, refetchEvento, selectEventoAtivo } = useActiveEvento();

  const estadoQuery = useQuery({
    queryKey: ['checkin', 'estado', eventoAtivo?.id],
    queryFn: () => checkinService.estado(eventoAtivo!.id),
    enabled: withCheckinState && !!eventoAtivo,
    refetchInterval: 30_000,
  });

  const missoesQuery = useQuery({
    queryKey: ['me', 'missoes', eventoAtivo?.id],
    queryFn: () => meService.missoes(eventoAtivo?.id),
    enabled: withMissions && !!eventoAtivo,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const alocacoesQuery = useQuery({
    queryKey: ['me', 'alocacoes', eventoAtivo?.id],
    queryFn: () => meService.alocacoes(eventoAtivo?.id),
    enabled: withAllocations && !!eventoAtivo,
    staleTime: 30_000,
  });

  const missionJoinQuery = useQuery({
    queryKey: ['me', 'ingresso-missao', eventoAtivo?.id],
    queryFn: () => meService.ingressoMissao(eventoAtivo?.id),
    enabled: withMissionJoin && !!eventoAtivo,
    staleTime: 30_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['me', 'notificacoes', eventoAtivo?.id],
    queryFn: () => meService.notificacoes(eventoAtivo?.id),
    enabled: withNotifications && !!eventoAtivo,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const missoes = missoesQuery.data?.missoes ?? [];
  const unreadMissionAssignmentsCount = missoesQuery.data?.unread_count ?? 0;
  const alocacoes = alocacoesQuery.data ?? null;
  const missionJoin = missionJoinQuery.data ?? null;
  const missionNotifications = notificationsQuery.data?.notificacoes ?? [];
  const unreadMissionNotificationCount = notificationsQuery.data?.unread_count ?? 0;
  const { setCheckinCache, checkinEstadoCache, checkinFuncaoCache } = useEventoStore();

  const checkinEstadoLive = estadoQuery.data?.estado ?? null;
  const checkinFuncaoLive = estadoQuery.data?.funcao ?? null;

  useEffect(() => {
    if (estadoQuery.data && eventoAtivo) {
      setCheckinCache({
        eventoId: eventoAtivo.id,
        estado: estadoQuery.data.estado,
        funcao: estadoQuery.data.funcao,
      });
    }
  }, [estadoQuery.data, eventoAtivo, setCheckinCache]);

  // Prefer live query data; fall back to persisted cache while query is loading
  const checkinEstado = checkinEstadoLive ?? checkinEstadoCache;
  const checkinFuncao = checkinFuncaoLive ?? checkinFuncaoCache;

  const checkinAvailability = useMemo(
    () => resolveCheckinAvailability(
      eventoAtivo?.fase,
      checkinEstado,
      isLoadingEvento,
      estadoQuery.isLoading,
      !!eventoAtivo,
      estadoQuery.isError,
    ),
    [checkinEstado, estadoQuery.isError, estadoQuery.isLoading, eventoAtivo, isLoadingEvento],
  );

  const alerts = useMemo(
    () => buildOperationalAlerts(eventoAtivo?.fase, eventoAtivo?.nome, missoes),
    [eventoAtivo?.fase, eventoAtivo?.nome, missoes],
  );

  return {
    eventoAtivo,
    eventosDisponiveis,
    isLoadingEvento,
    refetchEvento,
    selectEventoAtivo,
    checkinEstado,
    checkinFuncao,
    checkinAvailability,
    checkinEstadoQuery: estadoQuery,
    missoes,
    missoesQuery,
    alocacoes: alocacoes as AlocacoesResponse | null,
    alocacoesQuery,
    missionJoin: missionJoin as MissionJoinState | null,
    missionJoinQuery,
    missionNotifications: missionNotifications as MissionNotification[],
    notificationsQuery,
    alerts,
    pendingMissionCount: missoes.filter((missao) => missao.status === 'ATIVA' && missao.status_usuario !== 'CONCLUIDA').length,
    unreadMissionAssignmentsCount,
    unreadMissionNotificationCount,
  };
}
