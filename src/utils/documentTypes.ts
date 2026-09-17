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

// RG and CNH are Brazilian-only documents; the API still requires CPF for them
// even when the "Estrangeiro" flow is picked, so they're excluded here to avoid
// letting the user choose a document that will still fail validation.
export const FOREIGN_DOCUMENT_TYPE_OPTIONS = DOCUMENT_TYPE_OPTIONS.filter((option) =>
  isForeignAltDocumentType(option.value),
);
