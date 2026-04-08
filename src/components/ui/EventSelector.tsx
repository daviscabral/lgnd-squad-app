import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Evento } from '@/store/evento.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface EventSelectorProps {
  events: Evento[];
  selectedEventId: number | null;
  onSelect: (event: Evento) => void;
  title?: string;
}

export function EventSelector({
  events,
  selectedEventId,
  onSelect,
  title = 'Evento selecionado',
}: EventSelectorProps) {
  if (events.length <= 1) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
        {events.map((event) => {
          const active = selectedEventId === event.id;

          return (
            <TouchableOpacity
              key={event.id}
              onPress={() => onSelect(event)}
              style={[styles.chip, active && styles.chipActive]}
              activeOpacity={0.85}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {event.nome}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  title: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  list: { gap: spacing.sm, paddingRight: spacing.md },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  chipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.18)',
  },
  chipText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.text.primary,
  },
});
