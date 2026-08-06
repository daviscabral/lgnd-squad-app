import type { AuthUser } from '@/store/auth.store';
import { requiresCpfForProfile } from './profileRequirements';

export type CompletionItem = {
  key: 'account' | 'address' | 'health' | 'documents';
  titleKey: string;
  done: boolean;
  summaryKey: string;
  summaryOptions?: Record<string, unknown>;
};

function filled(value: string | undefined | null): boolean {
  return !!String(value ?? '').trim();
}

export function buildCompletionItems(participant: AuthUser | null): CompletionItem[] {
  if (!participant) {
    return [];
  }

  const isLegendario = (participant.tipo_pessoa ?? participant.role) === 'legendario';
  const shouldRequireCpf = requiresCpfForProfile({
    tipoPessoa: participant.tipo_pessoa,
    role: participant.role,
    documentoTipo: participant.documento_tipo,
    pais: participant.end_pais,
  });
  const isForeign = (() => {
    const pais = (participant.end_pais ?? '').trim().toLowerCase();
    return pais !== '' && !['brasil', 'br', 'brazil'].includes(pais);
  })();
  const accountOk = filled(participant.nome)
    && filled(participant.email)
    && filled(participant.telefone)
    && (!isLegendario || ((shouldRequireCpf ? filled(participant.cpf) : filled(participant.documento_numero)) && filled(participant.numero_legendario)));
  const addressOk = isForeign
    ? filled(participant.end_cidade)
    : [
        participant.end_cep,
        participant.end_rua,
        participant.end_numero,
        participant.end_bairro,
        participant.end_cidade,
        participant.end_estado,
      ].every(filled);
  const healthOk = [
    participant.contato_emerg_nome,
    participant.contato_emerg_tel,
    participant.contato_emerg_parentesco,
    participant.peso,
    participant.altura,
  ].every(filled);
  const documentos = (participant.documentos_fire ?? []).filter(
    (documento) => documento.tipo !== 'certidao_antecedentes',
  );
  const documentsRequired = isLegendario && documentos.length > 0;
  const pendingDocuments = documentos.filter((documento) => documento.requer_envio);
  const documentsOk = !documentsRequired || pendingDocuments.length === 0;

  return [
    {
      key: 'account',
      titleKey: 'home.card_basic',
      done: accountOk,
      summaryKey: accountOk ? 'home.basic_ok' : isLegendario ? (shouldRequireCpf ? 'home.basic_pending_legendario' : 'home.basic_pending_legendario_foreign') : 'home.basic_pending',
    },
    {
      key: 'address',
      titleKey: 'home.card_address',
      done: addressOk,
      summaryKey: addressOk ? 'home.address_ok' : (isForeign ? 'home.address_pending_foreign' : 'home.address_pending'),
    },
    {
      key: 'health',
      titleKey: 'home.card_health',
      done: healthOk,
      summaryKey: healthOk ? 'home.health_ok' : 'home.health_pending',
    },
    {
      key: 'documents',
      titleKey: 'home.card_documents',
      done: documentsOk,
      summaryKey: !documentsRequired ? 'home.docs_not_required' : documentsOk ? 'home.docs_ok' : 'home.docs_pending',
      summaryOptions: !documentsRequired || documentsOk ? undefined : { count: pendingDocuments.length },
    },
  ];
}

export function getPendingCompletionItems(participant: AuthUser | null): CompletionItem[] {
  return buildCompletionItems(participant).filter((item) => !item.done);
}
