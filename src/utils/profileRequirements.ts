import { isForeignAltDocumentType } from './documentTypes';

export function requiresCpfForProfile(params: {
  tipoPessoa?: string | null;
  role?: string | null;
  documentoTipo?: string | null;
  pais?: string | null;
}): boolean {
  const tipoPessoa = (params.tipoPessoa ?? params.role ?? '').trim().toLowerCase();
  if (tipoPessoa === 'civil') {
    return false;
  }

  const pais = (params.pais ?? 'Brasil').trim().toLowerCase();
  const isForeign = pais !== '' && !['brasil', 'br', 'brazil'].includes(pais);
  const hasAltDoc = isForeignAltDocumentType(params.documentoTipo);

  return !(isForeign && hasAltDoc);
}
