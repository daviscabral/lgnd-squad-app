export type BackendLangCode = 'pt_BR' | 'en_US' | 'es_ES';

export function toBackendLangCode(lang: string): BackendLangCode {
  if (lang.startsWith('en')) { return 'en_US'; }
  if (lang.startsWith('es')) { return 'es_ES'; }

  return 'pt_BR';
}
