export function extractStationCode(rawValue: string): string {
  const raw = String(rawValue ?? '').trim();
  if (!raw) return '';

  const normalizeCode = (value: string): string => {
    const trimmed = value.trim();
    return /^[A-Z]{2,5}-[A-Z0-9]+$/i.test(trimmed) ? trimmed.toUpperCase() : '';
  };

  const directCode = normalizeCode(raw);
  if (directCode) {
    return directCode;
  }

  try {
    const url = new URL(raw);
    const stationParam = url.searchParams.get('station');
    const stationCode = stationParam ? normalizeCode(stationParam) : '';
    if (stationCode) {
      return stationCode;
    }
  } catch {
    // not a URL
  }

  const embeddedCode = raw.match(/\b([A-Z]{2,5}-[A-Z0-9]+)\b/i);
  return embeddedCode ? embeddedCode[1].toUpperCase() : '';
}
