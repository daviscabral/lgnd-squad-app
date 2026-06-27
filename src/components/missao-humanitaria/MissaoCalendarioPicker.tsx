import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { MissaoVaga, prontidaoService } from '@/services/prontidao.service';

interface Props {
  eventoId: number;
  selectedStart: string | null;
  selectedEnd: string | null;
  onRangeChange: (start: string, end: string) => void;
}

type SlotStatus = 'disponivel' | 'limitado' | 'lotado' | 'indisponivel';

function slotStatus(vaga: MissaoVaga): SlotStatus {
  if (vaga.capacidade === 0) return 'indisponivel';
  if (vaga.disponivel <= 0) return 'lotado';
  if (vaga.disponivel <= 2) return 'limitado';
  return 'disponivel';
}

function slotColor(status: SlotStatus): string {
  switch (status) {
    case 'disponivel':   return '#00C851';
    case 'limitado':     return '#F5A623';
    case 'lotado':       return '#FF4444';
    case 'indisponivel': return colors.text.muted;
  }
}

// slotLabel is resolved inside the component via t() — this function is removed in favour of inline t() calls.

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isBetween(dateIso: string, startIso: string, endIso: string): boolean {
  return dateIso >= startIso && dateIso <= endIso;
}

/** Returns true when all slots between startIso and endIso (inclusive) are selectable. */
function rangeIsValid(
  startIso: string,
  endIso: string,
  slotMap: Map<string, MissaoVaga>,
): boolean {
  let current = parseDate(startIso);
  const end   = parseDate(endIso);

  while (current <= end) {
    const iso    = toIso(current);
    const slot   = slotMap.get(iso);
    const status = slot ? slotStatus(slot) : 'indisponivel';

    if (status === 'lotado' || status === 'indisponivel') {
      return false;
    }

    current.setDate(current.getDate() + 1);
  }

  return true;
}

export function MissaoCalendarioPicker({ eventoId, selectedStart, selectedEnd, onRangeChange }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const [pendingStart, setPendingStart] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['prontidao', 'vagas', eventoId],
    queryFn: () => prontidaoService.getMissaoVagas(eventoId),
    enabled: eventoId > 0,
    staleTime: 5 * 60 * 1000,
  });

  const vagas   = data ?? [];
  const slotMap = useMemo(
    () => new Map(vagas.map(v => [v.data, v])),
    [vagas],
  );

  const handleDayPress = (iso: string): void => {
    const slot   = slotMap.get(iso);
    const status = slot ? slotStatus(slot) : 'indisponivel';

    if (status === 'lotado' || status === 'indisponivel') {
      return;
    }

    if (!pendingStart) {
      setPendingStart(iso);
      return;
    }

    const start = pendingStart < iso ? pendingStart : iso;
    const end   = pendingStart < iso ? iso : pendingStart;

    if (!rangeIsValid(start, end, slotMap)) {
      setPendingStart(iso);
      return;
    }

    setPendingStart(null);
    onRangeChange(start, end);
  };

  const legendLabels: Record<SlotStatus, string> = {
    disponivel:   t('prontidao.calendar.slot_available'),
    limitado:     t('prontidao.calendar.slot_limited'),
    lotado:       t('prontidao.calendar.slot_full'),
    indisponivel: t('prontidao.calendar.slot_unavailable'),
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand.primary} />
        <Text style={styles.loadingText}>{t('prontidao.calendar.loading')}</Text>
      </View>
    );
  }

  if (error || vagas.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{t('prontidao.calendar.no_slots')}</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.legend}>
        {(['disponivel', 'limitado', 'lotado', 'indisponivel'] as SlotStatus[]).map(s => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: slotColor(s) }]} />
            <Text style={styles.legendText}>{legendLabels[s]}</Text>
          </View>
        ))}
      </View>

      {pendingStart && (
        <Text style={styles.hint}>{t('prontidao.calendar.hint_pick_end')}</Text>
      )}

      {selectedStart && selectedEnd && (
        <Text style={styles.rangeLabel}>
          {t('prontidao.calendar.range_selected', { start: selectedStart, end: selectedEnd })}
        </Text>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.grid}>
          {vagas.map(vaga => {
            const status     = slotStatus(vaga);
            const isBlocked  = status === 'lotado' || status === 'indisponivel';
            const isInRange  = selectedStart && selectedEnd
              ? isBetween(vaga.data, selectedStart, selectedEnd)
              : false;
            const isPending  = pendingStart === vaga.data;
            const dayLabel   = vaga.data.slice(8);
            const monthLabel = vaga.data.slice(5, 7);

            return (
              <TouchableOpacity
                key={vaga.data}
                disabled={isBlocked}
                onPress={() => handleDayPress(vaga.data)}
                style={[
                  styles.dayCell,
                  { borderColor: slotColor(status) },
                  isInRange  && styles.dayCellInRange,
                  isPending  && styles.dayCellPending,
                  isBlocked  && styles.dayCellBlocked,
                ]}
              >
                <Text style={[styles.dayMonth, isBlocked && styles.textMuted]}>
                  {monthLabel}
                </Text>
                <Text style={[styles.dayNumber, isBlocked && styles.textMuted]}>
                  {dayLabel}
                </Text>
                <Text style={[styles.daySlots, { color: slotColor(status) }]}>
                  {status === 'indisponivel' || status === 'lotado'
                    ? legendLabels[status]
                    : t(vaga.disponivel === 1
                        ? 'prontidao.calendar.slot_count_one'
                        : 'prontidao.calendar.slot_count_other',
                      { count: vaga.disponivel })}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  loadingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  emptyText: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: colors.text.secondary,
    fontSize: 12,
  },
  hint: {
    color: colors.brand.accent,
    fontSize: 12,
    marginBottom: spacing.xs,
    fontStyle: 'italic',
  },
  rangeLabel: {
    color: colors.text.primary,
    fontSize: 13,
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  dayCell: {
    width: 72,
    minHeight: 80,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: colors.background.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xs,
    gap: 2,
  },
  dayCellInRange: {
    backgroundColor: colors.background.elevated,
    borderColor: colors.brand.primary,
  },
  dayCellPending: {
    borderColor: colors.brand.accent,
    backgroundColor: colors.background.elevated,
  },
  dayCellBlocked: {
    opacity: 0.4,
  },
  dayMonth: {
    color: colors.text.secondary,
    fontSize: 11,
  },
  dayNumber: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '700',
  },
  daySlots: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  textMuted: {
    color: colors.text.muted,
  },
});
