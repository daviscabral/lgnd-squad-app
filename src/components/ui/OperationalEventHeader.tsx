import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Evento } from '@/store/evento.store';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EventSelector } from '@/components/ui/EventSelector';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface OperationalEventHeaderProps {
  title: string;
  eventoAtivo: Evento | null;
  eventosDisponiveis: Evento[];
  onSelectEvento: (evento: Evento) => void;
  selectorTitle?: string;
}

export function OperationalEventHeader({
  title,
  eventoAtivo,
  eventosDisponiveis,
  onSelectEvento,
  selectorTitle = 'Evento selecionado',
}: OperationalEventHeaderProps) {
  const hasMultipleEvents = eventosDisponiveis.length > 1;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={title}
        subtitle={hasMultipleEvents ? undefined : (eventoAtivo?.nome ?? undefined)}
        style={styles.header}
      />
      {hasMultipleEvents && (
        <View style={styles.selectorWrap}>
          <EventSelector
            events={eventosDisponiveis}
            selectedEventId={eventoAtivo?.id ?? null}
            onSelect={onSelectEvento}
            title={selectorTitle}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.primary,
  },
  header: {
    paddingBottom: spacing.sm,
  },
  selectorWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
});
