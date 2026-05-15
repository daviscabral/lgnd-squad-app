import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

import pt_BR from './locales/pt_BR';
import en_US from './locales/en_US';
import es_ES from './locales/es_ES';

const SUPPORTED_LANGS = ['pt_BR', 'en_US', 'es_ES'] as const;
export type SupportedLang = (typeof SUPPORTED_LANGS)[number];

function detectDeviceLocale(): SupportedLang {
  const tag = Localization.getLocales()[0]?.languageTag ?? '';
  if (tag.startsWith('pt')) return 'pt_BR';
  if (tag.startsWith('es')) return 'es_ES';
  return 'en_US';
}

i18n.use(initReactI18next).init({
  lng: detectDeviceLocale(),
  fallbackLng: 'en_US',
  resources: {
    pt_BR: { translation: pt_BR },
    en_US: { translation: en_US },
    es_ES: { translation: es_ES },
  },
  interpolation: { escapeValue: false },
  compatibilityJSON: 'v4',
});

export async function changeLocale(locale: string | undefined | null): Promise<void> {
  if (locale && SUPPORTED_LANGS.includes(locale as SupportedLang)) {
    await i18n.changeLanguage(locale);
  }
}

export default i18n;
