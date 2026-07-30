import type { TFunction } from 'i18next';
import { API_URL } from '@/config/api';
import { parseApiDate } from '@/utils/date';
import { Missao } from '@/services/me.service';
import { MissionUrgencyLevel } from './missoes.types';

/** Mesma convenção já usada em PerfilScreen.tsx para caminhos relativos de upload. */
export function resolveUploadUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }

  const baseUrl = API_URL.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${relativePath.replace(/^\/+/, '')}`;
}

export function parseMissionDate(value?: string | null): Date | null {
  return parseApiDate(value);
}

export function formatMissionDate(value?: string | null, options?: Intl.DateTimeFormatOptions): string {
  const parsed = parseMissionDate(value);
  if (!parsed) {
    return '';
  }

  const retval = parsed.toLocaleDateString('pt-BR', options ?? {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return retval;
}

export function missionCreatedAtTimestamp(missao: Pick<Missao, 'created_at' | 'inicio_at' | 'prazo_at' | 'id'>): number {
  const rawValue = missao.created_at ?? missao.inicio_at ?? missao.prazo_at ?? '';
  const parsed = rawValue ? parseMissionDate(rawValue)?.getTime() ?? Number.NaN : Number.NaN;
  return Number.isNaN(parsed) ? missao.id : parsed;
}

export function formatMissionDateTime(value?: string | null): string {
  return formatMissionDate(value);
}

export function formatMissionMessageDateTime(value?: string | null): string {
  return formatMissionDate(value);
}

export function formatMissionRelativeTime(milliseconds: number, t: TFunction): string {
  const totalMinutes = Math.max(1, Math.round(Math.abs(milliseconds) / 60000));
  if (totalMinutes < 60) {
    return t('missoes.time.minutes', { count: totalMinutes });
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) {
    return t('missoes.time.hours', { count: hours });
  }

  return t('missoes.time.hours_minutes', { hours, minutes });
}

export function formatCountLabel(count: number, singular: string, plural: string): string | null {
  if (count <= 0) return null;
  return `${count} ${count === 1 ? singular : plural}`;
}

export function getMissionUrgencyMeta(
  missao: Missao,
  currentUserId: number,
  nowTimestamp: number,
  t: TFunction,
): {
  level: MissionUrgencyLevel;
  label: string | null;
  sortRank: number;
  tone: 'critical' | 'warning' | null;
  isUrgent: boolean;
} {
  const deadlineAt = parseMissionDate(missao.prazo_at);
  const concluded = missao.status_usuario === 'CONCLUIDA' || missao.status === 'CONCLUIDA';
  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const canActOnAnyMission = !isQualquer
    || missao.status === 'ATIVA'
    || missao.executor_usuario_id === currentUserId;

  if (!deadlineAt || concluded || !canActOnAnyMission) {
    return { level: 'normal', label: null, sortRank: 3, tone: null, isUrgent: false };
  }

  const millisecondsLeft = deadlineAt.getTime() - nowTimestamp;
  const deadlineClock = deadlineAt.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (millisecondsLeft < 0) {
    return {
      level: 'overdue',
      label: t('missoes.card.urgency_overdue', { relative: formatMissionRelativeTime(millisecondsLeft, t) }),
      sortRank: 0,
      tone: 'critical',
      isUrgent: true,
    };
  }

  if (millisecondsLeft <= 30 * 60 * 1000) {
    return {
      level: 'critical',
      label: t('missoes.card.urgency_critical', { relative: formatMissionRelativeTime(millisecondsLeft, t) }),
      sortRank: 1,
      tone: 'critical',
      isUrgent: true,
    };
  }

  if (millisecondsLeft <= 2 * 60 * 60 * 1000) {
    return {
      level: 'warning',
      label: t('missoes.card.urgency_warning', { time: deadlineClock }),
      sortRank: 2,
      tone: 'warning',
      isUrgent: true,
    };
  }

  return { level: 'normal', label: null, sortRank: 3, tone: null, isUrgent: false };
}
