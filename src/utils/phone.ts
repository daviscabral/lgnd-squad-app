export type PhoneCountryCode = 'BR' | 'US' | 'CA' | 'AR' | 'PY' | 'UY' | 'CL' | 'MX' | 'PT' | 'ES' | 'OTHER';

export type PhoneParts = {
  country: PhoneCountryCode;
  dialCode: string;
  number: string;
};

export const PHONE_COUNTRIES: Array<{ code: PhoneCountryCode; label: string; dialCode: string }> = [
  { code: 'BR', label: 'Brasil (+55)', dialCode: '55' },
  { code: 'US', label: 'Estados Unidos (+1)', dialCode: '1' },
  { code: 'CA', label: 'Canadá (+1)', dialCode: '1' },
  { code: 'AR', label: 'Argentina (+54)', dialCode: '54' },
  { code: 'PY', label: 'Paraguai (+595)', dialCode: '595' },
  { code: 'UY', label: 'Uruguai (+598)', dialCode: '598' },
  { code: 'CL', label: 'Chile (+56)', dialCode: '56' },
  { code: 'MX', label: 'México (+52)', dialCode: '52' },
  { code: 'PT', label: 'Portugal (+351)', dialCode: '351' },
  { code: 'ES', label: 'Espanha (+34)', dialCode: '34' },
  { code: 'OTHER', label: 'Outro país', dialCode: '' },
];

function digitsOnly(value: string): string {
  return value.replace(/\D+/g, '');
}

export function parsePhone(value: string, defaultCountry: PhoneCountryCode = 'BR'): PhoneParts {
  const raw = value.trim();
  if (!raw) {
    const fallback = PHONE_COUNTRIES.find((item) => item.code === defaultCountry) ?? PHONE_COUNTRIES[0];
    return { country: fallback.code, dialCode: fallback.dialCode, number: '' };
  }

  const digits = digitsOnly(raw.startsWith('+') ? raw.slice(1) : raw);
  let match = PHONE_COUNTRIES.filter((item) => item.dialCode !== '').find((item) => digits.startsWith(item.dialCode));
  if (!raw.startsWith('+')) {
    match = PHONE_COUNTRIES.find((item) => item.code === defaultCountry) ?? PHONE_COUNTRIES[0];
    return { country: match.code, dialCode: match.dialCode, number: digits };
  }

  const bestMatch = PHONE_COUNTRIES
    .filter((item) => item.dialCode !== '' && digits.startsWith(item.dialCode))
    .sort((a, b) => b.dialCode.length - a.dialCode.length)[0];

  if (!bestMatch) {
    return { country: 'OTHER', dialCode: '', number: digits };
  }

  return {
    country: bestMatch.code,
    dialCode: bestMatch.dialCode,
    number: digits.slice(bestMatch.dialCode.length),
  };
}

export function formatPhoneNumber(value: string, country: PhoneCountryCode): string {
  const digits = digitsOnly(value);
  if (!digits) return '';

  if (country === 'US' || country === 'CA') {
    const us = digits.slice(0, 10);
    if (us.length <= 3) return `(${us}`;
    if (us.length <= 6) return `(${us.slice(0, 3)}) ${us.slice(3)}`;
    return `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}`;
  }

  if (country === 'BR') {
    const br = digits.slice(0, 11);
    if (br.length <= 2) return `(${br}`;
    if (br.length <= 6) return `(${br.slice(0, 2)}) ${br.slice(2)}`;
    if (br.length <= 10) return `(${br.slice(0, 2)}) ${br.slice(2, 6)}-${br.slice(6)}`;
    return `(${br.slice(0, 2)}) ${br.slice(2, 7)}-${br.slice(7)}`;
  }

  return (digits.match(/.{1,3}/g) ?? []).join(' ');
}

export function composePhone(parts: PhoneParts): string {
  const number = digitsOnly(parts.number);
  if (!number) return '';
  const dialCode = digitsOnly(parts.dialCode || (PHONE_COUNTRIES.find((item) => item.code === parts.country)?.dialCode ?? ''));
  return dialCode ? `+${dialCode}${number}` : `+${number}`;
}
