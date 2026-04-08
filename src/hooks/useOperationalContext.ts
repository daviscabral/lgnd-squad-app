import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useActiveEvento } from '@/hooks/useActiveEvento';
import { meService, Missao, AlocacoesResponse } from '@/services/me.service';
import { checkinService } from '@/services/checkin.service';

export interface OperationalAlert {
  id: string;
  icon: string;
  iconColor: string;
  title: string;
  body: string;
  tag: string;
  tagColor: string;
}

interface UseOperationalContextOptions {
  withCheckinState?: boolean;
  withMissions?: boolean;
  withAllocations?: boolean;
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
    .filter((missao) => missao.status === 'ATIVA')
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

export function useOperationalContext(options: UseOperationalContextOptions = {}) {
  const {
    withCheckinState = false,
    withMissions = false,
    withAllocations = false,
  } = options;
  const { eventoAtivo, isLoadingEvento, refetchEvento } = useActiveEvento();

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

  const missoes = missoesQuery.data ?? [];
  const alocacoes = alocacoesQuery.data ?? null;
  const checkinEstado = estadoQuery.data?.estado ?? 'OUT';

  const alerts = useMemo(
    () => buildOperationalAlerts(eventoAtivo?.fase, eventoAtivo?.nome, missoes),
    [eventoAtivo?.fase, eventoAtivo?.nome, missoes],
  );

  return {
    eventoAtivo,
    isLoadingEvento,
    refetchEvento,
    checkinEstado,
    checkinEstadoQuery: estadoQuery,
    missoes,
    missoesQuery,
    alocacoes: alocacoes as AlocacoesResponse | null,
    alocacoesQuery,
    alerts,
    pendingMissionCount: missoes.filter((missao) => missao.status === 'ATIVA').length,
  };
}
