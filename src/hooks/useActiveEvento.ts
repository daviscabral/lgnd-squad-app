import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useEventoStore } from '@/store/evento.store';
import { eventoService } from '@/services/evento.service';

export function useActiveEvento() {
  const {
    eventoAtivo,
    eventosDisponiveis,
    preferredEventoId,
    preferredEventoLoaded,
    setEventoAtivo,
    setEventosDisponiveis,
    restorePreferredEvento,
  } = useEventoStore();

  const eventoQuery = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    staleTime: 60_000,
  });

  const eventosQuery = useQuery({
    queryKey: ['eventos', 'ativos'],
    queryFn: eventoService.list,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!preferredEventoLoaded) {
      void restorePreferredEvento();
    }
  }, [preferredEventoLoaded, restorePreferredEvento]);

  useEffect(() => {
    if (eventosQuery.data !== undefined) {
      setEventosDisponiveis(eventosQuery.data);
    }
  }, [eventosQuery.data, setEventosDisponiveis]);

  useEffect(() => {
    const activeList = eventosQuery.data ?? [];
    const resolvedActive = eventoQuery.data ?? null;
    const currentSelectionStillAvailable = eventoAtivo && activeList.some((evento) => evento.id === eventoAtivo.id);
    const preferredEvent = preferredEventoId
      ? activeList.find((evento) => evento.id === preferredEventoId) ?? null
      : null;

    if (!activeList.length) {
      if (eventoAtivo !== null) {
        void setEventoAtivo(null);
      }
      return;
    }

    if (currentSelectionStillAvailable) {
      return;
    }

    if (preferredEvent) {
      if (eventoAtivo?.id !== preferredEvent.id) {
        void setEventoAtivo(preferredEvent);
      }
      return;
    }

    if (resolvedActive && activeList.some((evento) => evento.id === resolvedActive.id)) {
      if (eventoAtivo?.id !== resolvedActive.id) {
        void setEventoAtivo(resolvedActive);
      }
      return;
    }

    void setEventoAtivo(activeList[0] ?? null);
  }, [eventoAtivo, eventoQuery.data, eventosQuery.data, preferredEventoId, setEventoAtivo]);

  return {
    eventoAtivo: eventoAtivo ?? eventoQuery.data ?? eventosQuery.data?.[0] ?? null,
    eventosDisponiveis: eventosDisponiveis.length ? eventosDisponiveis : (eventosQuery.data ?? []),
    isLoadingEvento: eventoQuery.isLoading || eventosQuery.isLoading,
    refetchEvento: async () => {
      await Promise.all([eventoQuery.refetch(), eventosQuery.refetch()]);
    },
    selectEventoAtivo: setEventoAtivo,
  };
}
