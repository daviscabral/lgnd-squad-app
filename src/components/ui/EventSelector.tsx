import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Evento } from '@/store/evento.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface EventSelectorProps {
  events: Evento[];
  selectedEventId: number | null;
  onSelect: (event: Evento) => void;
  title?: string;
  compact?: boolean;
  compactPlaceholder?: string;
  compactAlertBadge?: string;
  alertLabelByEventId?: Record<number, string | null | undefined>;
}

function faseLabel(fase: Evento['fase']): string {
  if (fase === 'em_andamento') return 'Em andamento';
  if (fase === 'encerrado') return 'Encerrado';
  return 'Pré-evento';
}

export function EventSelector({
  events,
  selectedEventId,
  onSelect,
  title = 'Evento selecionado',
  compact = false,
  compactPlaceholder = 'Selecionar missão',
  compactAlertBadge,
  alertLabelByEventId,
}: EventSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedEvent = events.find((event) => event.id === selectedEventId) ?? null;

  const filteredEvents = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return events;

    return events.filter((event) => event.nome.toLowerCase().includes(normalized));
  }, [events, query]);

  return (
    <>
      {compact ? (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          style={styles.compactTrigger}
          activeOpacity={0.85}
          disabled={events.length <= 1}
        >
          <Text style={styles.compactValue} numberOfLines={1}>
            {selectedEvent?.nome ?? compactPlaceholder}
          </Text>
          {!!compactAlertBadge && (
            <View style={styles.compactBadge}>
              <Text style={styles.compactBadgeText}>{compactAlertBadge}</Text>
            </View>
          )}
          {events.length > 1 && (
            <MaterialCommunityIcons name="chevron-down" size={18} color={colors.text.primary} />
          )}
        </TouchableOpacity>
      ) : (
        events.length <= 1 ? null : (
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>

          <TouchableOpacity
            onPress={() => setOpen(true)}
            style={styles.trigger}
            activeOpacity={0.85}
          >
            <View style={styles.triggerTextBlock}>
              <Text style={styles.triggerValue}>
                {selectedEvent?.nome ?? 'Selecionar evento'}
              </Text>
              {selectedEvent && (
                <Text style={styles.triggerMeta}>
                  {faseLabel(selectedEvent.fase)}
                </Text>
              )}
            </View>
            <MaterialCommunityIcons name="chevron-down" size={20} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>
        )
      )}

      <Modal
        visible={open && events.length > 1}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
            <View style={styles.handle} />

            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Selecionar missão</Text>
                <Text style={styles.sheetSubtitle}>Escolha o evento ativo para continuar</Text>
              </View>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchRow}>
              <MaterialCommunityIcons name="magnify" size={18} color={colors.text.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar missão"
                placeholderTextColor={colors.text.muted}
                style={styles.searchInput}
              />
            </View>

            <ScrollView contentContainerStyle={styles.list}>
              {filteredEvents.map((event) => {
                const active = event.id === selectedEventId;
                const alertLabel = alertLabelByEventId?.[event.id] ?? null;

                return (
                  <TouchableOpacity
                    key={event.id}
                    onPress={() => {
                      onSelect(event);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={[styles.option, active && styles.optionActive]}
                    activeOpacity={0.85}
                  >
                    <View style={styles.optionMain}>
                      <View style={styles.optionTopRow}>
                        <Text style={[styles.optionName, active && styles.optionNameActive]}>
                          {event.nome}
                        </Text>
                        {!!alertLabel && (
                          <View style={styles.optionAlertBadge}>
                            <Text style={styles.optionAlertBadgeText}>{alertLabel}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.optionMeta}>{faseLabel(event.fase)}</Text>
                    </View>
                    {active && (
                      <MaterialCommunityIcons name="check-circle" size={20} color={colors.brand.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}

              {!filteredEvents.length && (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="calendar-search" size={28} color={colors.text.muted} />
                  <Text style={styles.emptyStateText}>Nenhuma missão encontrada.</Text>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  compactTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
    maxWidth: '100%',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  compactValue: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
    marginRight: spacing.sm,
  },
  compactBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.primary,
    marginRight: spacing.xs,
  },
  compactBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  trigger: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  triggerTextBlock: { flex: 1, gap: 2 },
  triggerValue: { color: colors.text.primary, fontSize: 15, fontWeight: '600' },
  triggerMeta: { color: colors.text.secondary, fontSize: 12 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    minHeight: '58%',
    maxHeight: '82%',
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sheetTitle: { color: colors.text.primary, fontSize: 20, fontWeight: '700' },
  sheetSubtitle: { color: colors.text.secondary, fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  list: { gap: spacing.sm, paddingBottom: spacing.lg },
  option: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  optionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  optionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionMain: { flex: 1, gap: 4 },
  optionName: { color: colors.text.primary, fontSize: 15, fontWeight: '600' },
  optionNameActive: { color: colors.text.primary },
  optionMeta: { color: colors.text.secondary, fontSize: 12 },
  optionAlertBadge: {
    minHeight: 22,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(200,16,46,0.16)',
    borderWidth: 1,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionAlertBadgeText: {
    color: colors.brand.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyStateText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
});
