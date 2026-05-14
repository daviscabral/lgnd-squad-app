import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { readOperationalCache, writeOperationalCache } from '@/db/operationalCacheDb';
import { Evento, useEventoStore } from '@/store/evento.store';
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
  const [cachedEventoAtivo, setCachedEventoAtivo] = useState<Evento | null>(null);
  const [cachedEventosDisponiveis, setCachedEventosDisponiveis] = useState<Evento[]>([]);
  const [cacheHydrated, setCacheHydrated] = useState(false);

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
    let mounted = true;

    const hydrateCache = async () => {
      const [activeCache, listCache] = await Promise.all([
        readOperationalCache<Evento | null>('evento:ativo'),
        readOperationalCache<Evento[]>('eventos:ativos'),
      ]);

      if (!mounted) {
        return;
      }

      setCachedEventoAtivo(activeCache ?? null);
      setCachedEventosDisponiveis(listCache ?? []);
      setCacheHydrated(true);
    };

    void hydrateCache();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!preferredEventoLoaded) {
      void restorePreferredEvento();
    }
  }, [preferredEventoLoaded, restorePreferredEvento]);

  useEffect(() => {
    const liveEventos = eventosQuery.data;
    if (liveEventos === undefined) {
      return;
    }

    setEventosDisponiveis(liveEventos);
    setCachedEventosDisponiveis(liveEventos);
    void writeOperationalCache('eventos:ativos', liveEventos);
  }, [eventosQuery.data, setEventosDisponiveis]);

  useEffect(() => {
    if (eventoQuery.data === undefined) {
      return;
    }

    setCachedEventoAtivo(eventoQuery.data);
    void writeOperationalCache('evento:ativo', eventoQuery.data);
  }, [eventoQuery.data]);

  useEffect(() => {
    const activeList = eventosQuery.data ?? cachedEventosDisponiveis;
    const resolvedActive = eventoQuery.data ?? cachedEventoAtivo ?? null;
    const currentSelectionStillAvailable = eventoAtivo && activeList.some((evento) => evento.id === eventoAtivo.id);
    const preferredEvent = preferredEventoId
      ? activeList.find((evento) => evento.id === preferredEventoId) ?? null
      : null;

    if (!activeList.length) {
      if (resolvedActive) {
        if (eventoAtivo?.id !== resolvedActive.id) {
          void setEventoAtivo(resolvedActive);
        }
        return;
      }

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
  }, [cachedEventoAtivo, cachedEventosDisponiveis, eventoAtivo, eventoQuery.data, eventosQuery.data, preferredEventoId, setEventoAtivo]);

  const resolvedEventoAtivo = eventoAtivo ?? eventoQuery.data ?? cachedEventoAtivo ?? cachedEventosDisponiveis[0] ?? null;
  const resolvedEventosDisponiveis = eventosDisponiveis.length
    ? eventosDisponiveis
    : (eventosQuery.data ?? cachedEventosDisponiveis);

  return {
    eventoAtivo: resolvedEventoAtivo,
    eventosDisponiveis: resolvedEventosDisponiveis,
    isLoadingEvento: !cacheHydrated || ((eventoQuery.isLoading || eventosQuery.isLoading) && !resolvedEventoAtivo && resolvedEventosDisponiveis.length === 0),
    refetchEvento: async () => {
      await Promise.all([eventoQuery.refetch(), eventosQuery.refetch()]);
    },
    selectEventoAtivo: setEventoAtivo,
  };
}
