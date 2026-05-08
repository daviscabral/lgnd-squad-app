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

export type SyncResult = {
  saved: number;
  skipped: number;
  errors: string[];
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

export async function pushSync(visits: SyncVisit[]): Promise<SyncResult> {
  const { data } = await api.post<{ ok: boolean; data: SyncResult }>(
    '/hakuna/sync',
    { visits },
  );
  return data.data;
}
