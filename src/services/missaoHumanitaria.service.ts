import { api, postMultipart } from './api';
import { createFilePart } from '@/utils/multipartFile';

export interface Profissao {
  id: number;
  nome: string;
}

export async function listProfissoes(): Promise<Profissao[]> {
  const { data } = await api.get<{ ok?: boolean; data?: { profissoes?: Profissao[] }; profissoes?: Profissao[] }>('/public/profissoes');

  return data.data?.profissoes ?? data.profissoes ?? [];
}

export type CandidaturaStatus =
  | 'rascunho'
  | 'enviado'
  | 'em_analise'
  | 'aprovado'
  | 'reprovado'
  | 'cancelado';

export interface VagaCalendario {
  data: string;
  capacidade: number;
  ocupacao: number;
  disponivel: number;
  observacoes: string;
}

export interface EventoProntidao {
  id: number;
  nome: string;
  slug: string;
  data_inicio: string;
  data_fim: string;
  fase: string;
  // true when the mission requires passport, CIVP, travel insurance, and vaccines
  internacional?: boolean;
}

export interface LookupLegendarioResult {
  found: boolean;
  usuario?: {
    id: number;
    nome: string;
    email: string;
    telefone: string;
    foto: string;
    numero_legendario: string;
    numero_squad: string;
    manada: string;
    top_nome: string;
    top_numero: string;
    nascimento: string;
    cpf: string | null;
    documento_tipo: string;
    documento_numero: string;
    profissao: string;
    end_cidade: string;
    end_estado: string;
    end_pais: string;
    alergias: string;
    comorbidades: boolean;
    comorbidades_detalhe: string;
    cirurgias: boolean;
    cirurgias_detalhe: string;
    medicacao_continua: boolean;
    medicacao_continua_detalhe: string;
    contato_emerg_nome: string;
    contato_emerg_tel: string;
    contato_emerg_parentesco: string;
    idioma_nivel_espanhol: string;
    idioma_nivel_ingles: string;
    registro_profissional_tipo: string;
    registro_profissional_numero: string;
    registro_profissional_uf: string;
  };
  candidatura_status: CandidaturaStatus | null;
}

export interface Candidatura {
  id: number;
  status: CandidaturaStatus;
  disponibilidade_inicio: string;
  disponibilidade_fim: string;
  passaporte_numero: string;
  passaporte_validade: string;
  civp_numero: string;
  tem_seguro_viagem: boolean;
  seguro_viagem_operadora: string;
  seguro_viagem_numero: string;
  seguro_viagem_validade: string;
  habilidades: string;
  experiencia_missao: string;
  motivacao: string;
  saude_fisica_obs: string;
  saude_emocional_obs: string;
  restricao_alimentar: string;
  vacina_febre_amarela: boolean;
  vacina_hepatite_a: boolean;
  vacina_hepatite_b: boolean;
  vacina_tifoide: boolean;
  vacina_covid: boolean;
  observacoes_candidato: string;
  observacoes_admin: string;
  created_at: string;
  updated_at: string;
}

export interface CandidaturaDocument {
  tipo: string;
  status: 'pendente' | 'valido' | 'invalido';
  arquivo_path: string;
  updated_at: string;
}

export interface CandidaturaState {
  evento: EventoProntidao | null;
  candidatura: Candidatura | null;
  documentos: CandidaturaDocument[];
}

export type CandidaturaPayload = Partial<
  Omit<Candidatura, 'id' | 'status' | 'observacoes_admin' | 'created_at' | 'updated_at'>
> & {
  action?: 'salvar' | 'enviar';
  profissao?: string;
};

export type DocumentoTipo = 'passaporte' | 'civp' | 'seguro_viagem' | 'atestado_medico_missao';

export interface UploadDocumentoPayload {
  tipo: DocumentoTipo;
  uri: string;
  name: string;
  mimeType?: string;
}

export const missaoHumanitariaService = {
  async lookupLegendario(numeroLegendario: string): Promise<LookupLegendarioResult> {
    const { data } = await api.get<{ ok: boolean; data: LookupLegendarioResult }>(
      '/public/missao-humanitaria/lookup',
      { params: { numero_legendario: numeroLegendario } },
    );
    return data.data;
  },

  async vagasCalendario(): Promise<{ evento: EventoProntidao; vagas: VagaCalendario[] }> {
    const { data } = await api.get<{
      ok: boolean;
      data: { evento: EventoProntidao; vagas: VagaCalendario[] };
    }>('/public/missao-humanitaria/vagas');
    return data.data;
  },

  async getCandidatura(): Promise<CandidaturaState> {
    const { data } = await api.get<{ ok: boolean; data: CandidaturaState }>(
      '/me/missao-humanitaria',
    );
    return data.data;
  },

  async saveCandidatura(payload: CandidaturaPayload): Promise<CandidaturaState> {
    const { data } = await api.post<{ ok: boolean; data: CandidaturaState }>(
      '/me/missao-humanitaria',
      payload,
    );
    return data.data;
  },

  async uploadDocumento(payload: UploadDocumentoPayload): Promise<{ documentos: CandidaturaDocument[] }> {
    const formData = new FormData();
    formData.append('tipo', payload.tipo);

    const ext = payload.name.split('.').pop()?.toLowerCase();
    const fallbackMime = ext === 'pdf' ? 'application/pdf' : 'image/jpeg';
    formData.append('arquivo', createFilePart({
      uri: payload.uri,
      name: payload.name,
      type: payload.mimeType ?? fallbackMime,
    }) as any);

    const result = await postMultipart<{ ok: boolean; data: { documentos: CandidaturaDocument[] } }>(
      '/me/missao-humanitaria/documentos',
      formData,
      { timeoutMs: 60_000, retryOnConnectivityFailure: true }, // MissaoHumanitariaApiController::uploadDocumento upserts by (usuario, tipo, evento, candidatura) -- safe to retry
    );
    return result.data;
  },
};
