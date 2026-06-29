/**
 * Serializes a Date object to a YYYY-MM-DD string using local calendar date.
 * Avoids UTC-offset issues that would occur with toISOString().
 */
export function isoDateFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');

  return `${y}-${m}-${d}`;
}

export function getDeviceTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

const API_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/**
 * Parses API datetime strings in two formats:
 *   - '2024-01-15 15:00:00' (no timezone suffix — treated as device-local)
 *   - '2024-01-15T15:00:00Z' (ISO with Z suffix — parsed as UTC by the runtime)
 */
export function parseApiDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const match = trimmed.match(API_DATE_PATTERN);
  if (match) {
    const [, year, month, day, hour = '00', minute = '00', second = '00'] = match;
    const parsed = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    );

    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Fallback for ISO strings with Z suffix (e.g. '2024-01-15T15:00:00Z')
  const parsed = new Date(trimmed);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a date-only value (day/month/year) in the given timezone.
 * Pass `timeZone` from `useUserTimezone()` to respect the user's profile setting.
 */
export function formatDate(value?: string | null, timeZone?: string): string {
  const parsed = parseApiDate(value);
  if (!parsed) {
    return '';
  }

  const retval = parsed.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: timeZone ?? getDeviceTimezone(),
  });

  return retval;
}

/**
 * Formats a datetime value (day/month/year + hour:minute) in the given timezone.
 * Pass `timeZone` from `useUserTimezone()` to respect the user's profile setting.
 */
export function formatDateTime(value?: string | null, timeZone?: string): string {
  const parsed = parseApiDate(value);
  if (!parsed) {
    return '';
  }

  const retval = parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timeZone ?? getDeviceTimezone(),
  });

  return retval;
}

export function apiDatetimeFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  return `${y}-${m}-${d} ${h}:${min}`;
}
