export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'RG', labelKey: 'document_type.rg' },
  { value: 'CNH', labelKey: 'document_type.cnh' },
  { value: 'Passaporte', labelKey: 'document_type.passport' },
  { value: 'Documento nacional', labelKey: 'document_type.national_document' },
  { value: 'DNI', labelKey: 'document_type.dni' },
  { value: 'CI', labelKey: 'document_type.ci' },
  { value: 'Cédula de identidade', labelKey: 'document_type.identity_card' },
  { value: 'Documento de residência', labelKey: 'document_type.residence_document' },
  { value: 'Outro', labelKey: 'document_type.other' },
] as const;

export function isForeignAltDocumentType(value?: string | null): boolean {
  const tipo = (value ?? '').trim().toUpperCase();
  return [
    'PASSAPORTE',
    'DOCUMENTO NACIONAL',
    'DNI',
    'CI',
    'CÉDULA DE IDENTIDADE',
    'CEDULA DE IDENTIDADE',
    'DOCUMENTO DE RESIDÊNCIA',
    'DOCUMENTO DE RESIDENCIA',
    'OUTRO',
  ].includes(tipo);
}
