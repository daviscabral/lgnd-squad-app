import { api } from './api';

export type ApiProntuario = {
  id: number;
  usuario_id: number;
  nome: string;
  cpf: string;
  nascimento: string | null;
  telefone: string | null;
  tipo_sanguineo: string | null;
  emerg_nome: string | null;
  emerg_tel: string | null;
  esposa_nome: string | null;
  esposa_tel: string | null;
  plano_nome: string | null;
  plano_numero: string | null;
  sus_numero: string | null;
  medical: Record<string, unknown> | null;
  risco: string | null;
  risco_label: string | null;
  imc: number | null;
  atendimentos?: ApiAtendimento[];
};

export type ApiHakunaUser = {
  usuario_id: number;
  nome: string;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  nascimento: string | null;
  prontuario_id: number | null;
  foto: string | null;
};

export type ApiAtendimento = {
  id: number;
  prontuario_id: number;
  exercicio_id: number | null;
  exercicio_nome: string | null;
  evento_id: number | null;
  evento_nome: string | null;
  queixa: string | null;
  conduta: string | null;
  pa: string | null;
  fc: string | null;
  spo2: string | null;
  temp: string | null;
  obs: string | null;
  extended_json: string | null;
  hakuna_nome: string | null;
  created_at: string | null;
};

export type ApiExercicio = {
  id: number;
  nome: string;
  status: string | null;
  data_inicio: string | null;
  data_fim: string | null;
};

export type ApiEvento = {
  id: number;
  nome: string;
  fase: string | null;
};

export type SyncPack = {
  people: ApiProntuario[];
  users: ApiHakunaUser[];
  exercicios: ApiExercicio[];
  eventos: ApiEvento[];
  synced_at: number;
};

export type SyncVisit = {
  local_id: string;
  prontuario_id: number;
  exercicio_id: number | null;
  evento_id: number | null;
  queixa: string;
  conduta: string;
  pa: string;
  fc: string;
  spo2: string;
  temp: string;
  obs: string;
  extended_json: string | null;
  created_at: string;
};

export type SyncProntuario = {
  local_id: string;
  local_prontuario_id: number;
  remote_id: number | null;
  usuario_id: number;
  fields: {
    tipo_sanguineo?: string;
    emerg_nome?: string;
    emerg_tel?: string;
    esposa_nome?: string;
    esposa_tel?: string;
    plano_nome?: string;
    plano_numero?: string;
    sus_numero?: string;
  };
  medical: Record<string, unknown> | null;
  updated_at: string;
};

export type SyncResult = {
  prontuarios?: {
    saved: number;
    skipped: number;
    errors: string[];
    mappings: Array<{
      local_id: string;
      local_prontuario_id: number;
      server_id: number;
      usuario_id: number;
      prontuario: ApiProntuario;
    }>;
  };
  visits?: {
    saved: number;
    skipped: number;
    errors: string[];
  };
};

export type FireDocumentReviewStatus = 'todos' | 'pendente' | 'valido' | 'invalido';

export type FireDocumentReviewType = 'atestado_medico' | 'certificado_curso_teorico_fire';

export type FireDocumentReviewRow = {
  id: number;
  usuario_id: number;
  evento_id: number | null;
  tipo: FireDocumentReviewType;
  status: Exclude<FireDocumentReviewStatus, 'todos'>;
  arquivo_path: string | null;
  validade_ate: string | null;
  observacoes: string | null;
  validado_em: string | null;
  nome: string | null;
  email: string | null;
  cpf: string | null;
  numero_legendario: string | null;
  evento_nome: string | null;
  validado_por_nome: string | null;
};

export type FireDocumentReviewEvento = {
  id: number;
  nome: string;
};

export type FireDocumentReviewListResponse = {
  eventos: FireDocumentReviewEvento[];
  tipos: FireDocumentReviewType[];
  rows: FireDocumentReviewRow[];
};

export async function downloadSync(exercicioId: number = 0, eventoId: number = 0): Promise<SyncPack> {
  const { data } = await api.get<{ ok: boolean; data: SyncPack }>(
    '/hakuna/sync',
    { params: { exercicio_id: exercicioId, evento_id: eventoId } },
  );
  return data.data;
}

export async function fetchExercicios(): Promise<ApiExercicio[]> {
  const { data } = await api.get<{ ok: boolean; data: { exercicios: ApiExercicio[] } }>(
    '/hakuna/exercicios',
  );
  return data.data.exercicios;
}

export async function fetchProntuario(id: number): Promise<ApiProntuario> {
  const { data } = await api.get<{ ok: boolean; data: { prontuario: ApiProntuario } }>(
    '/hakuna/prontuario',
    { params: { id } },
  );
  return data.data.prontuario;
}

export async function searchProntuarios(q: string): Promise<ApiProntuario[]> {
  const { data } = await api.get<{ ok: boolean; data: { results: ApiProntuario[] } }>(
    '/hakuna/search',
    { params: { q } },
  );
  return data.data.results;
}

export async function pushSync(payload: { visits?: SyncVisit[]; prontuarios?: SyncProntuario[] }): Promise<SyncResult> {
  const { data } = await api.post<{ ok: boolean; data: SyncResult }>(
    '/hakuna/sync',
    payload,
  );
  return data.data;
}

export async function fetchFireDocuments(params?: {
  evento_id?: number;
  status?: FireDocumentReviewStatus;
  tipo?: FireDocumentReviewType | 'todos';
  q?: string;
}): Promise<FireDocumentReviewListResponse> {
  const { data } = await api.get<{ ok: boolean; data: FireDocumentReviewListResponse }>(
    '/hakuna/documentos',
    { params },
  );
  return data.data;
}

export async function fetchFireDocument(id: number): Promise<FireDocumentReviewRow> {
  const { data } = await api.get<{ ok: boolean; data: { documento: FireDocumentReviewRow } }>(
    '/hakuna/documento',
    { params: { id } },
  );
  return data.data.documento;
}

export type ApiUserSearchResult = ApiHakunaUser;

export type CreateProntuarioPayload = {
  usuario_id: number;
  tipo_sanguineo?: string;
  emerg_nome?: string;
  emerg_tel?: string;
  esposa_nome?: string;
  esposa_tel?: string;
  plano_nome?: string;
  plano_numero?: string;
  sus_numero?: string;
};

export async function searchUsers(q: string): Promise<ApiUserSearchResult[]> {
  const { data } = await api.get<{ ok: boolean; data: { results: ApiUserSearchResult[] } }>(
    '/hakuna/users/search',
    { params: { q } },
  );
  return data.data.results;
}

export async function createProntuario(payload: CreateProntuarioPayload): Promise<ApiProntuario> {
  const { data } = await api.post<{ ok: boolean; data: { prontuario: ApiProntuario } }>(
    '/hakuna/prontuario',
    payload,
  );
  return data.data.prontuario;
}

export async function reviewFireDocument(payload: {
  id: number;
  status: Exclude<FireDocumentReviewStatus, 'todos'>;
  validade_ate?: string;
  observacoes?: string;
}): Promise<FireDocumentReviewRow> {
  const formData = new FormData();
  formData.append('id', String(payload.id));
  formData.append('status', payload.status);
  if (payload.validade_ate) {
    formData.append('validade_ate', payload.validade_ate);
  }
  if (payload.observacoes) {
    formData.append('observacoes', payload.observacoes);
  }

  const { data } = await api.post<{ ok: boolean; data: { documento: FireDocumentReviewRow } }>(
    '/hakuna/documento/review',
    formData,
  );
  return data.data.documento;
}
