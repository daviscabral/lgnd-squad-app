import { AppState } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import * as Location from 'expo-location';
import { useQuery } from '@tanstack/react-query';

import { readOperationalCache, writeOperationalCache } from '@/db/operationalCacheDb';
import { useActiveEvento } from '@/hooks/useActiveEvento';
import { meService, Missao, AlocacoesResponse, MissionJoinState, MissionNotification } from '@/services/me.service';
import { checkinService } from '@/services/checkin.service';
import { useEventoStore } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';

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

let lastLocationHeartbeatSentAt = 0;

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
  const isOffline = useNetworkStore((state) => state.isOffline);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');
  const [cachedMissoes, setCachedMissoes] = useState<{ missoes: Missao[]; unread_count: number } | null>(null);
  const [cachedAlocacoes, setCachedAlocacoes] = useState<AlocacoesResponse | null>(null);
  const [cachedMissionJoin, setCachedMissionJoin] = useState<MissionJoinState | null>(null);
  const [cachedNotifications, setCachedNotifications] = useState<{ notificacoes: MissionNotification[]; unread_count: number } | null>(null);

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

  useEffect(() => {
    if (!eventoAtivo?.id) {
      setCachedMissoes(null);
      setCachedAlocacoes(null);
      setCachedMissionJoin(null);
      setCachedNotifications(null);
      return;
    }

    let mounted = true;

    const hydrateCache = async () => {
      const cacheReads: Array<Promise<unknown>> = [
        withMissions ? readOperationalCache<{ missoes: Missao[]; unread_count: number }>(`missoes:${eventoAtivo.id}`) : Promise.resolve(null),
        withAllocations ? readOperationalCache<AlocacoesResponse>(`alocacoes:${eventoAtivo.id}`) : Promise.resolve(null),
        withMissionJoin ? readOperationalCache<MissionJoinState>(`ingresso-missao:${eventoAtivo.id}`) : Promise.resolve(null),
        withNotifications ? readOperationalCache<{ notificacoes: MissionNotification[]; unread_count: number }>(`notificacoes:${eventoAtivo.id}`) : Promise.resolve(null),
      ];

      const [missoesCache, alocacoesCache, missionJoinCache, notificationsCache] = await Promise.all(cacheReads);

      if (!mounted) {
        return;
      }

      setCachedMissoes((missoesCache as { missoes: Missao[]; unread_count: number } | null) ?? null);
      setCachedAlocacoes((alocacoesCache as AlocacoesResponse | null) ?? null);
      setCachedMissionJoin((missionJoinCache as MissionJoinState | null) ?? null);
      setCachedNotifications((notificationsCache as { notificacoes: MissionNotification[]; unread_count: number } | null) ?? null);
    };

    void hydrateCache();

    return () => {
      mounted = false;
    };
  }, [eventoAtivo?.id, withAllocations, withMissionJoin, withMissions, withNotifications]);

  useEffect(() => {
    if (!eventoAtivo?.id || !missoesQuery.data) {
      return;
    }

    setCachedMissoes(missoesQuery.data);
    void writeOperationalCache(`missoes:${eventoAtivo.id}`, missoesQuery.data);
  }, [eventoAtivo?.id, missoesQuery.data]);

  useEffect(() => {
    if (!eventoAtivo?.id || !alocacoesQuery.data) {
      return;
    }

    setCachedAlocacoes(alocacoesQuery.data);
    void writeOperationalCache(`alocacoes:${eventoAtivo.id}`, alocacoesQuery.data);
  }, [alocacoesQuery.data, eventoAtivo?.id]);

  useEffect(() => {
    if (!eventoAtivo?.id || !missionJoinQuery.data) {
      return;
    }

    setCachedMissionJoin(missionJoinQuery.data);
    void writeOperationalCache(`ingresso-missao:${eventoAtivo.id}`, missionJoinQuery.data);
  }, [eventoAtivo?.id, missionJoinQuery.data]);

  useEffect(() => {
    if (!eventoAtivo?.id || !notificationsQuery.data) {
      return;
    }

    setCachedNotifications(notificationsQuery.data);
    void writeOperationalCache(`notificacoes:${eventoAtivo.id}`, notificationsQuery.data);
  }, [eventoAtivo?.id, notificationsQuery.data]);

  const resolvedMissoesData = missoesQuery.data ?? cachedMissoes;
  const resolvedAlocacoesData = alocacoesQuery.data ?? cachedAlocacoes;
  const resolvedMissionJoinData = missionJoinQuery.data ?? cachedMissionJoin;
  const resolvedNotificationsData = notificationsQuery.data ?? cachedNotifications;
  const missoes = resolvedMissoesData?.missoes ?? [];
  const unreadMissionAssignmentsCount = resolvedMissoesData?.unread_count ?? 0;
  const alocacoes = resolvedAlocacoesData ?? null;
  const missionJoin = resolvedMissionJoinData ?? null;
  const missionNotifications = resolvedNotificationsData?.notificacoes ?? [];
  const unreadMissionNotificationCount = resolvedNotificationsData?.unread_count ?? 0;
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

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setIsAppActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const eventoId = eventoAtivo?.id ?? 0;
    if (
      !isAppActive
      || isOffline
      || eventoId <= 0
      || eventoAtivo?.tipo === 'fire'
      || checkinEstado !== 'IN'
    ) {
      return undefined;
    }

    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    const startWatch = async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted || cancelled) {
        return;
      }

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10_000,
          distanceInterval: 10,
        },
        (loc) => {
          const now = Date.now();
          if (now - lastLocationHeartbeatSentAt < 10_000) {
            return;
          }
          lastLocationHeartbeatSentAt = now;

          checkinService.sendLocation({
            evento_id: eventoId,
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            acc: loc.coords.accuracy ?? null,
          }).catch(() => {
            // Best-effort heartbeat; check-in remains the blocking presence contract.
          });
        },
      );
    };

    startWatch().catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [checkinEstado, eventoAtivo?.id, eventoAtivo?.tipo, isAppActive, isOffline]);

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
    isOffline,
    hasCachedOperationalData: !!(resolvedMissoesData || resolvedAlocacoesData || resolvedMissionJoinData || resolvedNotificationsData),
    refreshContext: async () => {
      const tasks: Array<Promise<unknown>> = [refetchEvento()];
      if (withCheckinState && eventoAtivo) tasks.push(estadoQuery.refetch());
      if (withMissions && eventoAtivo) tasks.push(missoesQuery.refetch());
      if (withAllocations && eventoAtivo) tasks.push(alocacoesQuery.refetch());
      if (withMissionJoin && eventoAtivo) tasks.push(missionJoinQuery.refetch());
      if (withNotifications && eventoAtivo) tasks.push(notificationsQuery.refetch());
      await Promise.all(tasks);
    },
  };
}
