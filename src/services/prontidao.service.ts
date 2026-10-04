import { api, postMultipart } from './api';
import { toBackendLangCode } from '@/utils/langCode';
import { createFilePart } from '@/utils/multipartFile';

export type DocumentoTipo = 'passaporte' | 'documento_identidade' | 'civp' | 'seguro_viagem' | 'atestado_medico_missao';

export type MissaoStatus =
  | 'rascunho'
  | 'enviado'
  | 'em_analise'
  | 'lista_espera'
  | 'aguardando_documentos'
  | 'aprovado'
  | 'reprovado'
  | 'cancelado';

export interface Missao {
  id: number;
  nome: string;
  slug: string;
  // true means the mission requires passport, CIVP, travel insurance and vaccines
  internacional: boolean;
  // false means the check-in vehicle option is hidden (air/chartered travel only)
  missao_permite_veiculo: boolean;
  fase: string;
  data_inicio?: string;
  data_fim?: string;
  end_cidade?: string;
  end_estado?: string;
  vagas_disponiveis: number;
  // true when at least one slot row exists in missao_vagas; false means open check-in (no candidacy required)
  tem_vagas: boolean;
}

export interface MissaoVaga {
  data: string;              // 'YYYY-MM-DD'
  capacidade: number;
  ocupacao: number;
  disponivel: number;
  observacoes?: string;
}

export interface MissaoCandidatura {
  id: number;
  evento_id?: number;
  status: MissaoStatus;
  updated_at?: string;
  observacoes_admin?: string;
  nome?: string;
  cpf?: string;
  email?: string;
  telefone?: string;
  data_nascimento?: string;
  nacionalidade?: string;
  estado_civil?: string;
  end_cidade?: string;
  end_estado?: string;
  end_pais?: string;
  igreja_pista_regiao?: string;
  lider_referencia_lgnd?: string;
  idioma_nivel_espanhol?: string;
  idioma_nivel_ingles?: string;
  idiomas_outros?: string;
  disponibilidade_inicio?: string;
  disponibilidade_fim?: string;
  status_disponibilidade?: string;
  periodo_ida_inicio?: string;
  periodo_ida_fim?: string;
  permanencia_max_dias?: number;
  retorno_limite?: string;
  pode_estender?: boolean;
  flexibilidade_rota?: boolean;
  passagem_comprada?: boolean;
  voo_ida_numero?: string;
  companhia_ida?: string;
  aeroporto_saida?: string;
  chegada_data_hora?: string;
  voo_volta_numero?: string;
  companhia_volta?: string;
  aeroporto_retorno?: string;
  profissao?: string;
  registro_profissional_tipo?: string;
  registro_profissional_numero?: string;
  registro_profissional_uf?: string;
  passaporte_numero?: string;
  passaporte_validade?: string;
  civp_numero?: string;
  tem_seguro_viagem?: boolean;
  seguro_viagem_operadora?: string;
  seguro_viagem_numero?: string;
  seguro_viagem_validade?: string;
  restricao_alimentar?: string;
  tipo_sanguineo?: string;
  medicamentos_missao?: string;
  eventos_medicos_graves?: string;
  condicao_respiratoria?: string;
  limitacao_fisica?: string;
  apto_caminhar?: boolean;
  apto_alojamento?: boolean;
  apto_baixa_sanitaria?: boolean;
  declara_apto_risco?: boolean;
  acompanhamento_psicologico?: boolean;
  medicacao_controlada?: boolean;
  historico_crise_emocional?: boolean;
  obedece_ordens_pressao?: boolean;
  ciente_sofrimento?: boolean;
  alergias?: string;
  comorbidades?: boolean;
  comorbidades_detalhe?: string;
  cirurgias?: boolean;
  cirurgias_detalhe?: string;
  medicacao_continua?: boolean;
  medicacao_continua_detalhe?: string;
  saude_fisica_obs?: string;
  saude_emocional_obs?: string;
  vacina_febre_amarela?: boolean;
  vacina_hepatite_a?: boolean;
  vacina_hepatite_b?: boolean;
  vacina_tifoide?: boolean;
  vacina_covid?: boolean;
  motivacao?: string;
  experiencia_missao?: string;
  habilidades?: string;
  treinamentos_resumo?: string;
  habilidades_praticas?: string;
  participou_missao_humanitaria?: boolean;
  atuou_desastre_real?: boolean;
  tarefas_simples_disposto?: string;
  expectativa_funcao_especifica?: string;
  pode_atuar_legalmente_exterior?: string;
  aceita_realocacao?: boolean;
  restricao_alojamento?: string;
  autorizacao_familia?: boolean;
  condicao_financeira?: boolean;
  acionamento_curto_prazo?: boolean;
  impedimento_migratorio?: boolean;
  equipamentos_epi?: string;
  equipamentos_comunicacao?: string;
  equipamentos_apoio?: string;
  recursos_tecnicos?: string;
  autonomia_dias?: string;
  declara_equipamentos_responsabilidade?: boolean;
  observacoes_candidato?: string;
  emergencia_nome?: string;
  emergencia_telefone?: string;
  emergencia_relacao?: string;
  autorizacao_tratamento_emergencial?: boolean;
  chegada_estimada?: string;
  partida_estimada?: string;
  transporte_proprio?: boolean;
  transporte_obs?: string;
}

export interface LookupResult {
  found: boolean;
  usuario?: Record<string, unknown>;
  auth_user?: import('@/store/auth.store').AuthUser;
  candidatura_status: MissaoStatus | null;
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
}

export interface AceiteConfig {
  tipo_aceite: string;
  obrigatorio: boolean;
  ordem: number;
  texto: string;
}

export interface AceiteRegistrado {
  tipo_aceite: string;
  aceito?: boolean;
  aceito_em?: string;
  versao_termo?: string | null;
}

export interface DocumentoCandidatura {
  tipo: string;
  status: 'pendente' | 'valido' | 'invalido' | string;
  arquivo_path: string;
  updated_at: string;
}

export interface MinhaCandidaturaState {
  evento: Missao | null;
  usuario?: Partial<MissaoCandidatura> | null;
  candidatura: MissaoCandidatura | null;
  documentos: DocumentoCandidatura[];
  aceites?: AceiteRegistrado[];
}

export { toBackendLangCode } from '@/utils/langCode';

export const prontidaoService = {
  async getMissoes(): Promise<Missao[]> {
    const { data } = await api.get<{ ok: boolean; data: { missoes: Missao[] } }>(
      '/public/prontidao/missoes',
    );

    return data.data.missoes;
  },

  async lookupLegendario(
    eventoId: number,
    numero: string,
    email?: string,
    cpf?: string,
    documentoTipo?: string,
    documentoNumero?: string,
  ): Promise<LookupResult> {
    const params: Record<string, string | number> = { evento_id: eventoId, numero_legendario: numero };
    if (email) {
      params['email'] = email;
    }
    if (cpf) {
      params['cpf'] = cpf;
    }
    if (documentoTipo) {
      params['documento_tipo'] = documentoTipo;
    }
    if (documentoNumero) {
      params['documento_numero'] = documentoNumero;
    }

    const { data } = await api.get<{ ok: boolean; data: LookupResult }>(
      '/public/prontidao/lookup',
      { params },
    );

    return data.data;
  },

  async getMissaoVagas(eventoId: number): Promise<MissaoVaga[]> {
    const { data } = await api.get<{ ok: boolean; data: { vagas: MissaoVaga[] } }>(
      '/public/prontidao/vagas',
      { params: { evento_id: eventoId } },
    );

    return data.data.vagas;
  },

  async getMinhaCandidatura(eventoId: number): Promise<MinhaCandidaturaState> {
    const { data } = await api.get<{ ok: boolean; data: MinhaCandidaturaState }>(
      '/me/prontidao',
      { params: { evento_id: eventoId } },
    );

    return data.data;
  },

  async salvarCandidatura(
    eventoId: number,
    payload: Partial<MissaoCandidatura> & { action?: 'salvar' | 'enviar' },
  ): Promise<MinhaCandidaturaState> {
    const { data } = await api.post<{ ok: boolean; data: MinhaCandidaturaState }>(
      '/me/prontidao',
      payload,
      { params: { evento_id: eventoId } },
    );

    return data.data;
  },

  async getAceitesPublicos(eventoId: number, lang: string): Promise<AceiteConfig[]> {
    const langCode = toBackendLangCode(lang);
    const { data } = await api.get<{ ok: boolean; data: { aceites: AceiteConfig[] } }>(
      '/public/prontidao/aceites',
      { params: { evento_id: eventoId, lang: langCode } },
    );

    return data.data.aceites;
  },

  async registrarAceites(eventoId: number, tipos: string[]): Promise<void> {
    await api.post(
      '/me/prontidao/aceites',
      { aceites: tipos },
      { params: { evento_id: eventoId } },
    );
  },

  async uploadDocumento(
    eventoId: number,
    tipo: DocumentoTipo,
    file: { uri: string; name: string; mimeType?: string },
  ): Promise<{ documentos: DocumentoCandidatura[] }> {
    const formData = new FormData();
    formData.append('tipo', tipo);

    const ext = file.name.split('.').pop()?.toLowerCase();
    const fallbackMime = ext === 'pdf' ? 'application/pdf' : 'image/jpeg';
    formData.append('arquivo', createFilePart({
      uri: file.uri,
      name: file.name,
      type: file.mimeType ?? fallbackMime,
    }) as unknown as Blob);

    const result = await postMultipart<{ ok: boolean; data: { documentos: DocumentoCandidatura[] } }>(
      `/me/prontidao/documentos?evento_id=${eventoId}`,
      formData,
      { timeoutMs: 60_000, retryOnConnectivityFailure: true }, // same MissaoHumanitariaApiController::uploadDocumento upsert as missaoHumanitaria.service.ts -- safe to retry
    );

    return result.data;
  },
};
