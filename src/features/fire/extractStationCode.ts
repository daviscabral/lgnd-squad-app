export function extractStationCode(rawValue: string): string {
  const raw = String(rawValue ?? '').trim();
  if (!raw) return '';

  if (/^ST-[A-Z0-9]+$/i.test(raw)) {
    return raw.toUpperCase();
  }

  try {
    const url = new URL(raw);
    const stationParam = url.searchParams.get('station');
    if (stationParam && /^ST-[A-Z0-9]+$/i.test(stationParam.trim())) {
      return stationParam.trim().toUpperCase();
    }
  } catch {
    // not a URL
  }

  const embeddedCode = raw.match(/(ST-[A-Z0-9]+)/i);
  return embeddedCode ? embeddedCode[1].toUpperCase() : '';
}
