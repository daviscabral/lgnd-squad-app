import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useEventoStore } from '@/store/evento.store';
import { eventoService } from '@/services/evento.service';

export function useActiveEvento() {
  const {
    eventoAtivo,
    eventosDisponiveis,
    setEventoAtivo,
    setEventosDisponiveis,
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
    if (eventosQuery.data !== undefined) {
      setEventosDisponiveis(eventosQuery.data);
    }
  }, [eventosQuery.data, setEventosDisponiveis]);

  useEffect(() => {
    const activeList = eventosQuery.data ?? [];
    const resolvedActive = eventoQuery.data ?? null;
    const currentSelectionStillAvailable = eventoAtivo && activeList.some((evento) => evento.id === eventoAtivo.id);

    if (!activeList.length) {
      if (eventoAtivo !== null) {
        setEventoAtivo(null);
      }
      return;
    }

    if (currentSelectionStillAvailable) {
      return;
    }

    if (resolvedActive && activeList.some((evento) => evento.id === resolvedActive.id)) {
      if (eventoAtivo?.id !== resolvedActive.id) {
        setEventoAtivo(resolvedActive);
      }
      return;
    }

    setEventoAtivo(activeList[0] ?? null);
  }, [eventoAtivo, eventoQuery.data, eventosQuery.data, setEventoAtivo]);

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
