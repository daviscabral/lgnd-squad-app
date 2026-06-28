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

/** All months (year + 1-based month) spanned by the vagas array. */
function monthsInRange(vagas: MissaoVaga[]): Array<{ year: number; month: number }> {
  if (vagas.length === 0) {
    return [];
  }

  const first = parseDate(vagas[0].data);
  const last  = parseDate(vagas[vagas.length - 1].data);
  const result: Array<{ year: number; month: number }> = [];
  let cur = new Date(first.getFullYear(), first.getMonth(), 1);
  const end = new Date(last.getFullYear(), last.getMonth(), 1);

  while (cur <= end) {
    result.push({ year: cur.getFullYear(), month: cur.getMonth() + 1 });
    cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
  }

  return result;
}

/**
 * Builds week rows for a month as ISO strings, with nulls for padding cells.
 * Week starts on Sunday.
 */
function buildWeeks(year: number, month: number): (string | null)[][] {
  const firstDow    = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = [];

  for (let i = 0; i < firstDow; i++) {
    cells.push(null);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return weeks;
}

// Jan 7, 2024 is a Sunday — use as anchor for weekday label derivation.
const DOW_ANCHOR = new Date(2024, 0, 7);

interface MonthGridProps {
  year: number;
  month: number;
  slotMap: Map<string, MissaoVaga>;
  selectedStart: string | null;
  selectedEnd: string | null;
  pendingStart: string | null;
  locale: string;
  onDayPress: (iso: string) => void;
  t: ReturnType<typeof useTranslation>['t'];
}

function MonthGrid({
  year,
  month,
  slotMap,
  selectedStart,
  selectedEnd,
  pendingStart,
  locale,
  onDayPress,
  t,
}: MonthGridProps): React.JSX.Element {
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));

  const dowLabels = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(
      new Date(DOW_ANCHOR.getFullYear(), DOW_ANCHOR.getMonth(), DOW_ANCHOR.getDate() + i),
    ),
  );

  const weeks = buildWeeks(year, month);

  return (
    <View style={gridStyles.month}>
      <Text style={gridStyles.monthLabel}>
        {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
      </Text>

      <View style={gridStyles.dowRow}>
        {dowLabels.map((label, i) => (
          <View key={i} style={gridStyles.cell}>
            <Text style={gridStyles.dowLabel}>{label}</Text>
          </View>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={gridStyles.weekRow}>
          {week.map((iso, di) => {
            if (!iso) {
              return <View key={di} style={gridStyles.cell} />;
            }

            const slot    = slotMap.get(iso);
            const status  = slot ? slotStatus(slot) : 'indisponivel';
            const blocked = status === 'lotado' || status === 'indisponivel';

            const isStart   = iso === selectedStart || iso === pendingStart;
            const isEnd     = iso === selectedEnd;
            const inRange   = selectedStart && selectedEnd
              ? isBetween(iso, selectedStart, selectedEnd)
              : false;
            const isPending = iso === pendingStart;

            const dayNum = parseInt(iso.slice(8), 10);
            const dotColor = blocked ? 'transparent' : slotColor(status);

            return (
              <TouchableOpacity
                key={iso}
                onPress={() => { if (!blocked) { onDayPress(iso); } }}
                disabled={blocked}
                style={[
                  gridStyles.cell,
                  inRange && gridStyles.cellInRange,
                  (isStart || isEnd) && gridStyles.cellSelected,
                ]}
                activeOpacity={0.7}
              >
                <Text style={[
                  gridStyles.dayNum,
                  blocked && gridStyles.dayNumBlocked,
                  (isStart || isEnd) && gridStyles.dayNumSelected,
                  isPending && !selectedEnd && gridStyles.dayNumPending,
                ]}>
                  {dayNum}
                </Text>
                <View style={[gridStyles.dot, { backgroundColor: dotColor }]} />
                {slot && !blocked && (
                  <Text style={[gridStyles.slotCount, { color: slotColor(status) }]}>
                    {t(
                      slot.disponivel === 1
                        ? 'prontidao.calendar.slot_count_one'
                        : 'prontidao.calendar.slot_count_other',
                      { count: slot.disponivel },
                    )}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function MissaoCalendarioPicker({
  eventoId,
  selectedStart,
  selectedEnd,
  onRangeChange,
}: Props): React.JSX.Element {
  const { t, i18n } = useTranslation();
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
  const months = useMemo(() => monthsInRange(vagas), [vagas]);

  const handleDayPress = (iso: string): void => {
    if (!pendingStart) {
      setPendingStart(iso);
      return;
    }

    const start = pendingStart <= iso ? pendingStart : iso;
    const end   = pendingStart <= iso ? iso : pendingStart;

    if (!rangeIsValid(start, end, slotMap)) {
      setPendingStart(iso);
      return;
    }

    setPendingStart(null);
    onRangeChange(start, end);
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand.primary} />
        <Text style={styles.subtext}>{t('prontidao.calendar.loading')}</Text>
      </View>
    );
  }

  if (error || vagas.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.subtext}>{t('prontidao.calendar.no_slots')}</Text>
      </View>
    );
  }

  // Intl requires BCP 47 hyphen tags (pt-BR), but i18n.language may use underscores (pt_BR).
  const locale = (i18n.language ?? 'pt-BR').replace('_', '-');

  return (
    <View style={styles.container}>
      <View style={styles.legend}>
        {(['disponivel', 'limitado', 'lotado', 'indisponivel'] as SlotStatus[]).map(s => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: slotColor(s) }]} />
            <Text style={styles.legendText}>
              {t(`prontidao.calendar.slot_${s}` as Parameters<typeof t>[0])}
            </Text>
          </View>
        ))}
      </View>

      {pendingStart && (
        <Text style={styles.hint}>{t('prontidao.calendar.hint_pick_end')}</Text>
      )}

      {selectedStart && selectedEnd && (
        <View style={styles.rangeBanner}>
          <Text style={styles.rangeLabel}>
            {t('prontidao.calendar.range_selected', { start: selectedStart, end: selectedEnd })}
          </Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} scrollEnabled={false}>
        {months.map(({ year, month }) => (
          <MonthGrid
            key={`${year}-${month}`}
            year={year}
            month={month}
            slotMap={slotMap}
            selectedStart={selectedStart}
            selectedEnd={selectedEnd}
            pendingStart={pendingStart}
            locale={locale}
            onDayPress={handleDayPress}
            t={t}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const gridStyles = StyleSheet.create({
  month: {
    marginBottom: spacing.lg,
    backgroundColor: colors.background.primary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  monthLabel: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  dowRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    minHeight: 64,
    justifyContent: 'center',
  },
  cellInRange: {
    backgroundColor: colors.background.elevated,
  },
  cellSelected: {
    backgroundColor: colors.brand.primary,
    borderRadius: 10,
  },
  dowLabel: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  dayNum: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  dayNumBlocked: {
    color: colors.text.muted,
    opacity: 0.35,
  },
  dayNumSelected: {
    color: '#000',
  },
  dayNumPending: {
    color: colors.brand.primary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 4,
  },
  slotCount: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 3,
    textAlign: 'center',
  },
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  center: {
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  subtext: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: colors.text.secondary,
    fontSize: 11,
  },
  hint: {
    color: colors.text.secondary,
    fontSize: 13,
    marginBottom: spacing.xs,
    lineHeight: 18,
  },
  rangeBanner: {
    backgroundColor: colors.background.elevated,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  rangeLabel: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
