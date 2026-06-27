import { api } from './api';

export type MissaoStatus =
  | 'rascunho'
  | 'enviado'
  | 'em_analise'
  | 'aprovado'
  | 'reprovado'
  | 'cancelado';

export interface Missao {
  id: number;
  nome: string;
  slug: string;
  // true means the mission requires passport, CIVP, travel insurance and vaccines
  internacional: boolean;
  fase: string;
  vagas_disponiveis: number;
}

export interface MissaoVaga {
  id: number;
  data: string;              // 'YYYY-MM-DD'
  capacidade: number;
  ocupacao: number;
  observacoes?: string;
}

export interface MissaoCandidatura {
  id: number;
  evento_id: number;
  status: MissaoStatus;
  disponibilidade_inicio?: string;
  disponibilidade_fim?: string;
  profissao?: string;
  passaporte_numero?: string;
  passaporte_validade?: string;
  civp_numero?: string;
  tem_seguro_viagem?: boolean;
  seguro_viagem_operadora?: string;
  seguro_viagem_numero?: string;
  seguro_viagem_validade?: string;
  restricao_alimentar?: string;
  saude_fisica_obs?: string;
  saude_emocional_obs?: string;
  vacina_febre_amarela?: boolean;
  vacina_febre_amarela_validade?: string;
  vacina_hepatite_a?: boolean;
  vacina_hepatite_b?: boolean;
  vacina_tifoide?: boolean;
  vacina_covid?: boolean;
  motivacao?: string;
  experiencia_missao?: string;
  habilidades?: string;
  observacoes_candidato?: string;
}

export interface LookupResult {
  encontrado: boolean;
  numero_legendario?: number;
  nome?: string;
  numero_squad?: string;
  manada?: string;
}

export const prontidaoService = {
  async getMissoes(): Promise<Missao[]> {
    const { data } = await api.get<{ ok: boolean; data: Missao[] }>(
      '/public/prontidao/missoes',
    );

    return data.data;
  },

  async lookupLegendario(eventoId: number, numero: string): Promise<LookupResult> {
    const { data } = await api.get<{ ok: boolean; data: LookupResult }>(
      '/public/prontidao/lookup',
      { params: { evento_id: eventoId, numero } },
    );

    return data.data;
  },

  async getMissaoVagas(eventoId: number): Promise<MissaoVaga[]> {
    const { data } = await api.get<{ ok: boolean; data: MissaoVaga[] }>(
      '/public/prontidao/vagas',
      { params: { evento_id: eventoId } },
    );

    return data.data;
  },

  async getMinhaCandidatura(eventoId: number): Promise<MissaoCandidatura | null> {
    const { data } = await api.get<{ ok: boolean; data: MissaoCandidatura | null }>(
      '/me/prontidao',
      { params: { evento_id: eventoId } },
    );

    return data.data;
  },

  async salvarCandidatura(
    eventoId: number,
    payload: Partial<MissaoCandidatura> & { action?: 'salvar' | 'enviar' },
  ): Promise<MissaoCandidatura> {
    const { data } = await api.post<{ ok: boolean; data: MissaoCandidatura }>(
      '/me/prontidao',
      { evento_id: eventoId, ...payload },
    );

    return data.data;
  },
};
