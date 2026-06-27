import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { DocumentoTipo, MissaoCandidatura, prontidaoService } from '@/services/prontidao.service';

// Payload type that carries eventoId alongside the candidatura fields so
// the mutation caller does not need to thread eventoId separately.
interface SalvarCandidaturaPayload extends Partial<MissaoCandidatura> {
  eventoId: number;
  action?: 'salvar' | 'enviar';
}

export function useMissoes() {
  return useQuery({
    queryKey: ['prontidao', 'missoes'],
    queryFn: prontidaoService.getMissoes,
    staleTime: 5 * 60_000,
  });
}

export function useMissaoVagas(eventoId: number) {
  return useQuery({
    queryKey: ['prontidao', 'vagas', eventoId],
    queryFn: () => prontidaoService.getMissaoVagas(eventoId),
    enabled: eventoId > 0,
    staleTime: 5 * 60_000,
  });
}

export function useMinhaCandidatura(eventoId: number) {
  return useQuery({
    queryKey: ['prontidao', 'candidatura', eventoId],
    queryFn: async () => {
      const state = await prontidaoService.getMinhaCandidatura(eventoId);
      return state.candidatura;
    },
    enabled: eventoId > 0,
    staleTime: 60_000,
  });
}

export function useMinhaCandidaturaState(eventoId: number) {
  return useQuery({
    queryKey: ['prontidao', 'candidatura-state', eventoId],
    queryFn: () => prontidaoService.getMinhaCandidatura(eventoId),
    enabled: eventoId > 0,
    staleTime: 60_000,
  });
}

export function useSalvarCandidatura() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventoId, ...payload }: SalvarCandidaturaPayload) =>
      prontidaoService.salvarCandidatura(eventoId, payload),
    onSuccess: (_, { eventoId }) => {
      void queryClient.invalidateQueries({ queryKey: ['prontidao', 'candidatura', eventoId] });
      void queryClient.invalidateQueries({ queryKey: ['prontidao', 'candidatura-state', eventoId] });
    },
  });
}

interface UploadDocumentoPayload {
  eventoId: number;
  tipo: DocumentoTipo;
  file: { uri: string; name: string; mimeType?: string };
}

export function useUploadDocumento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventoId, tipo, file }: UploadDocumentoPayload) =>
      prontidaoService.uploadDocumento(eventoId, tipo, file),
    onSuccess: (_, { eventoId }) => {
      void queryClient.invalidateQueries({ queryKey: ['prontidao', 'candidatura-state', eventoId] });
    },
  });
}
