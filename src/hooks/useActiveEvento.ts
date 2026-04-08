import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useEventoStore } from '@/store/evento.store';
import { eventoService } from '@/services/evento.service';

export function useActiveEvento() {
  const { eventoAtivo, setEventoAtivo } = useEventoStore();

  const eventoQuery = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (eventoQuery.data !== undefined) {
      setEventoAtivo(eventoQuery.data);
    }
  }, [eventoQuery.data, setEventoAtivo]);

  return {
    eventoAtivo: eventoAtivo ?? eventoQuery.data ?? null,
    isLoadingEvento: eventoQuery.isLoading,
    refetchEvento: eventoQuery.refetch,
  };
}
