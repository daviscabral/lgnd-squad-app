import { api, postMultipart } from './api';
import { AuthUser } from '@/store/auth.store';
import { createFilePart } from '@/utils/multipartFile';

export interface Alocacao {
  equipe_id: number | null;
  equipe: string;
  turno: string;
}

export interface AlocacoesResponse {
  evento: { id: number; nome: string } | null;
  alocacoes: Alocacao[];
}

export type MissaoParticipationStatus =
  | 'PENDENTE'
  | 'AUTOATRIBUIDA'
  | 'EM_ANDAMENTO'
  | 'CONCLUIDA'
  | 'DESISTIU'
  | 'REMOVIDA';

export type MissaoGrupoLista = 'disponivel' | 'minha_ativa' | 'aguardando_outros' | 'concluida';

export interface MissaoMembro {
  usuario_id: number;
  nome: string;
  status_membro: MissaoParticipationStatus;
}

export interface MissaoChecklistItem {
  id: number;
  descricao: string;
  concluido: boolean;
}

export interface MissaoFoto {
  id: number;
  usuario_id: number;
  caminho: string;
  criado_em: string;
}

export interface Missao {
  id: number;
  titulo: string;
  descricao: string;
  localizacao: string | null;
  prioridade: 'normal' | 'importante' | 'urgente';
  checklist: MissaoChecklistItem[];
  checklist_progresso: { concluidos: number; total: number };
  fotos: MissaoFoto[];
  status: 'ATIVA' | 'EM_EXECUCAO' | 'CONCLUIDA' | 'CANCELADA';
  created_at: string | null;
  tipo_conclusao: 'TODOS' | 'QUALQUER';
  executor_usuario_id: number | null;
  usuario_id?: number | null;
  usuario_ids?: number[];
  usuario_nomes?: string[];
  status_usuario: MissaoParticipationStatus;
  equipe_id?: number | null;
  equipe_nome: string;
  origem_equipe_id?: number | null;
  origem_equipe_nome?: string;
  concluded_at: string | null;
  inicio_at: string | null;
  prazo_at: string | null;
  recorrente_id?: number | null;
  competencia_data?: string | null;
  vencida: boolean;
  concluido_em_usuario: string | null;
  /** Só populado para participações via pool público -- missões legadas TODOS/QUALQUER vêm null. */
  iniciado_em_usuario: string | null;
  visualizada: boolean;
  membros: MissaoMembro[];
  publico_pool: boolean;
  publico_tipo: 'servidor' | 'participante' | null;
  vagas_total: number | null;
  vagas_preenchidas: number;
  grupo_lista: MissaoGrupoLista;
  pode_autoatribuir: boolean;
  pode_iniciar: boolean;
  pode_finalizar: boolean;
  pode_desistir: boolean;
}

export interface MissoesResponse {
  missoes: Missao[];
  unread_count: number;
}

export interface EventoOption {
  id: number;
  nome: string;
}

export interface TeamOption {
  id: number;
  nome: string;
}

export interface ShiftOption {
  id: number;
  nome: string;
}

export interface MissionJoinRequest {
  id: number;
  status: 'PENDENTE' | 'APROVADA' | 'REJEITADA' | 'CANCELADA';
  equipe_id: number | null;
  equipe_nome: string;
  turno_id: number | null;
  turno_nome: string;
  observacoes: string;
  resolvido_em: string | null;
}

export interface MissionJoinState {
  evento: EventoOption | null;
  tipo?: string;
  has_vagas?: boolean;
  candidatura_status?: string | null;
  alocado: boolean;
  alocacao: {
    equipe: string;
    turno: string;
  } | null;
  solicitacao: MissionJoinRequest | null;
  equipes: TeamOption[];
  turnos: ShiftOption[];
}

export interface QrCodeResponse {
  payload: string;
  qr_code: string;
}

export interface SaveProfilePayload {
  nome: string;
  email?: string;
  telefone?: string;
  data_nascimento?: string;
  cpf?: string;
  documento_tipo?: string;
  documento_numero?: string;
  numero_legendario?: string;
  numero_squad?: string;
  profissao?: string;
  end_cep?: string;
  end_rua?: string;
  end_numero?: string;
  end_complemento?: string;
  end_bairro?: string;
  end_cidade?: string;
  end_estado?: string;
  end_pais?: string;
  alergias?: string;
  problemas_saude?: string;
  peso?: string;
  altura?: string;
  comorbidades?: boolean;
  comorbidades_detalhe?: string;
  cirurgias?: boolean;
  cirurgias_detalhe?: string;
  medicacao_continua?: boolean;
  medicacao_continua_detalhe?: string;
  contato_emerg_nome?: string;
  contato_emerg_tel?: string;
  contato_emerg_parentesco?: string;
  senha?: string;
  senha_confirmacao?: string;
  idioma?: string;
  timezone?: string;
  aceite_termo?: boolean;
  aceite_lgpd?: boolean;
}

export type SelfServiceDocumentType =
  | 'atestado_medico'
  | 'certificado_curso_teorico_fire'
  | 'certidao_antecedentes'
  | 'documento_identificacao'
  | 'carteira_vacinacao';

export interface UploadDocumentoPayload {
  tipo: SelfServiceDocumentType;
  evento_id?: number;
  uri: string;
  name: string;
  mimeType?: string;
}

export interface MeuDocumento {
  tipo: SelfServiceDocumentType;
  status: 'pendente' | 'valido' | 'invalido';
  arquivo_path: string;
  validade_ate: string | null;
  observacoes: string;
  validado_em: string | null;
  expirado: boolean;
  enviado: boolean;
}

export interface MissionJoinPayload {
  evento_id: number;
  equipe_id?: number;
  turno_id?: number;
  observacoes?: string;
}

export interface MissionNotification {
  id: number;
  titulo: string;
  mensagem: string;
  prioridade: 'normal' | 'importante' | 'urgente';
  equipe_nome: string;
  usuario_id: number | null;
  usuario_nome: string | null;
  created_at: string;
  lido_em: string | null;
}

export interface MissionNotificationsResponse {
  notificacoes: MissionNotification[];
  unread_count: number;
}

export interface MissionManagerAllocation {
  usuario_id: number;
  nome: string;
  cpf: string | null;
  turno_id: number | null;
  turno: string;
}

export interface MissionManagerParticipant {
  usuario_id: number;
  nome: string;
  funcao: string;
  equipe_id: number | null;
  equipe_nome: string;
  turno_id: number | null;
  turno_nome: string;
}

export interface MissionManagerMessage {
  id: number;
  titulo: string;
  mensagem: string;
  prioridade: 'normal' | 'importante' | 'urgente';
  created_at: string;
  equipe_nome: string;
  usuario_id: number | null;
  usuario_nome: string | null;
}

export interface MissionRecurringTemplate {
  id: number;
  titulo: string;
  descricao: string;
  tipo_conclusao: 'TODOS' | 'QUALQUER';
  inicio_hora: string;
  prazo_hora: string | null;
  data_inicio: string;
  data_fim: string | null;
  ativo: boolean;
  equipe_id: number;
  equipe_nome: string;
}

export interface MissionManagementState {
  can_manage: boolean;
  equipes: TeamOption[];
  turnos: ShiftOption[];
  selected_equipe_id: number | null;
  alocacoes: MissionManagerAllocation[];
  participantes: MissionManagerParticipant[];
  missoes: Array<Pick<Missao, 'id' | 'titulo' | 'descricao' | 'status' | 'prioridade' | 'created_at' | 'tipo_conclusao' | 'inicio_at' | 'prazo_at' | 'concluded_at' | 'equipe_nome' | 'recorrente_id' | 'competencia_data' | 'usuario_id' | 'usuario_ids' | 'usuario_nomes' | 'membros' | 'origem_equipe_id' | 'origem_equipe_nome' | 'publico_pool' | 'publico_tipo' | 'vagas_total' | 'vagas_preenchidas'> & { equipe_id: number | null }>;
  recorrencias: MissionRecurringTemplate[];
  mensagens: MissionManagerMessage[];
}

export const meService = {
  async me(): Promise<AuthUser> {
    const { data } = await api.get<{ ok: boolean; data: AuthUser }>('/me');
    return data.data;
  },

  async saveProfile(payload: SaveProfilePayload): Promise<AuthUser> {
    const { data } = await api.post<{ ok: boolean; data: AuthUser }>('/me/profile', payload);
    return data.data;
  },

  async uploadFoto(uri: string, name: string, mimeType?: string): Promise<AuthUser> {
    const formData = new FormData();
    formData.append('foto', createFilePart({
      uri,
      name,
      type: mimeType ?? 'image/jpeg',
    }) as any);

    const data = await postMultipart<{ ok: boolean; data: AuthUser }>(
      '/me/foto',
      formData,
      { retryOnConnectivityFailure: true }, // MeApiController::uploadFoto overwrites usuarios.foto -- safe to retry
    );
    return data.data;
  },

  async uploadDocumento(payload: UploadDocumentoPayload): Promise<AuthUser> {
    const formData = new FormData();
    formData.append('tipo', payload.tipo);
    if (payload.evento_id) {
      formData.append('evento_id', String(payload.evento_id));
    }
    const ext = payload.name.split('.').pop()?.toLowerCase();
    const fallbackMime = ext === 'pdf' ? 'application/pdf' : 'image/jpeg';
    formData.append('arquivo', createFilePart({
      uri: payload.uri,
      name: payload.name,
      type: payload.mimeType ?? fallbackMime,
    }) as any);

    const data = await postMultipart<{ ok: boolean; data: { user: AuthUser } }>(
      '/me/documentos/upload',
      formData,
      { timeoutMs: 60_000, retryOnConnectivityFailure: true }, // MeApiController::uploadDocumento upserts by (usuario, tipo, evento) -- safe to retry
    );
    return data.data.user;
  },

  async documentos(): Promise<MeuDocumento[]> {
    const { data } = await api.get<{ ok: boolean; data: { documentos: MeuDocumento[] } }>('/me/documentos');
    return data.data.documentos;
  },

  async qrcode(): Promise<QrCodeResponse> {
    const { data } = await api.get<{ ok: boolean; data: QrCodeResponse }>('/me/qrcode');
    return data.data;
  },

  async alocacoes(eventoId?: number): Promise<AlocacoesResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: AlocacoesResponse }>('/me/alocacoes', { params });
    return data.data;
  },

  async missoes(eventoId?: number): Promise<MissoesResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissoesResponse }>('/me/missoes', { params });
    return data.data;
  },

  async toggleMissao(missaoId: number): Promise<{ missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario']; concluido_em_usuario: string | null }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario']; concluido_em_usuario: string | null } }>(
      '/me/missoes/toggle',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async assumirMissao(missaoId: number): Promise<{ missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/assumir',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async assumirTarefaPublica(missaoId: number, eventoId: number): Promise<{ missao_id: number; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/publica/assumir',
      { missao_id: missaoId, evento_id: eventoId },
    );
    return data.data;
  },

  async iniciarMissao(missaoId: number): Promise<{ missao_id: number; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/iniciar',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async finalizarMissao(missaoId: number): Promise<{ missao_id: number; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/finalizar',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async desistirMissao(missaoId: number, motivo: string): Promise<{ missao_id: number; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/desistir',
      { missao_id: missaoId, motivo },
    );
    return data.data;
  },

  async toggleChecklistItem(itemId: number): Promise<{ id: number; concluido: boolean }> {
    const { data } = await api.post<{ ok: boolean; data: { id: number; concluido: boolean } }>(
      '/me/missoes/checklist/toggle',
      { item_id: itemId },
    );
    return data.data;
  },

  async uploadMissaoFotos(
    missaoId: number,
    files: Array<{ uri: string; name: string; mimeType?: string }>,
  ): Promise<MissaoFoto[]> {
    const formData = new FormData();
    formData.append('missao_id', String(missaoId));
    // O backend espera o formato de array multi-arquivo do PHP, que só é
    // montado quando o nome do campo termina em "[]" -- sem isso, o PHP
    // mantém apenas o último arquivo enviado, descartando os demais.
    files.forEach((file) => {
      formData.append('fotos[]', createFilePart({
        uri: file.uri,
        name: file.name,
        type: file.mimeType ?? 'image/jpeg',
      }) as any);
    });

    const data = await postMultipart<{ ok: boolean; data: { fotos: MissaoFoto[] } }>(
      '/me/missoes/fotos/upload',
      formData,
      { timeoutMs: 120_000 }, // no retry: MeApiController::uploadMissaoFotos purely appends rows, a retry after a lost response would duplicate photos
    );
    return data.data.fotos;
  },

  async marcarMissoesVisualizadas(eventoId: number): Promise<void> {
    await api.post('/me/missoes/read', { evento_id: eventoId });
  },

  async ingressoMissao(eventoId?: number): Promise<MissionJoinState> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissionJoinState }>('/me/ingresso-missao', { params });
    return data.data;
  },

  async solicitarIngressoMissao(payload: MissionJoinPayload): Promise<{ id: number; status: 'PENDENTE' }> {
    const { data } = await api.post<{ ok: boolean; data: { id: number; status: 'PENDENTE' } }>(
      '/me/ingresso-missao',
      payload,
    );
    return data.data;
  },

  async notificacoes(eventoId?: number): Promise<MissionNotificationsResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissionNotificationsResponse }>('/me/notificacoes', { params });
    return data.data;
  },

  async gestaoMissoes(eventoId?: number, equipeId?: number): Promise<MissionManagementState> {
    const params: Record<string, number> = {};
    if (eventoId) params.evento_id = eventoId;
    if (equipeId) params.equipe_id = equipeId;
    const { data } = await api.get<{ ok: boolean; data: MissionManagementState }>('/me/missoes/gestao', { params });
    return data.data;
  },

  async acaoGestaoMissoes(payload: Record<string, unknown>): Promise<MissionManagementState> {
    const { data } = await api.post<{ ok: boolean; data: MissionManagementState }>('/me/missoes/gestao', payload);
    return data.data;
  },

  // Fallback usado pelo detalhe de missão quando o coordenador abre uma
  // missão que ele gerencia mas da qual não é participante pessoal (por isso
  // não aparece no feed de missoes() acima).
  async missaoDetalheGestao(eventoId: number, missaoId: number): Promise<Missao> {
    const { data } = await api.get<{ ok: boolean; data: { missao: Missao } }>('/me/missoes/gestao/detalhe', {
      params: { evento_id: eventoId, missao_id: missaoId },
    });
    return data.data.missao;
  },

  async marcarNotificacaoLida(id: number): Promise<void> {
    await api.post('/me/notificacoes/read', { id });
  },

  async marcarTodasNotificacoesLidas(eventoId: number): Promise<void> {
    await api.post('/me/notificacoes/read', { evento_id: eventoId, mark_all: true });
  },

  async deletarNotificacoes(ids: number[]): Promise<void> {
    await api.post('/me/notificacoes/read', { action: 'delete', ids });
  },

  async registerPushToken(token: string): Promise<void> {
    await api.post('/me/push-token', { token });
  },
};
