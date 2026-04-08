import React from 'react';
import { Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventSelector } from '@/components/ui/EventSelector';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface FloatingOperationalHeaderProps {
  eventoAtivo: Evento | null;
  eventosDisponiveis: Evento[];
  onSelectEvento: (evento: Evento) => void;
}

export function FloatingOperationalHeader({
  eventoAtivo,
  eventosDisponiveis,
  onSelectEvento,
}: FloatingOperationalHeaderProps) {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const nomeCurto = user?.nome?.split(' ')[0] ?? 'Pessoa';

  const handleLogout = () => {
    Alert.alert(
      'Sair da conta',
      'Deseja encerrar a sessão neste dispositivo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/auth/logout');
            } catch {
              // segue mesmo se falhar
            }
            await logout();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <Image
        source={require('../../../assets/logo.png')}
        style={[styles.logo, { top: insets.top + 14 }]}
        resizeMode="contain"
      />
      <View style={styles.container}>
        <View style={styles.row}>
          <View style={styles.userBlock}>
            <Text style={styles.userName} numberOfLines={1}>{nomeCurto}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} activeOpacity={0.8}>
            <Text style={styles.logoutText}>Sair</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.row}>
          <View style={styles.eventBlock}>
            <Text style={styles.eventLabel}>Missão atual</Text>
            <Text style={styles.eventName} numberOfLines={1}>
              {eventoAtivo?.nome ?? 'Sem missão ativa'}
            </Text>
          </View>
          <EventSelector
            events={eventosDisponiveis}
            selectedEventId={eventoAtivo?.id ?? null}
            onSelect={onSelectEvento}
            compact
            actionLabel="Trocar"
          />
        </View>
      </View>
    </View>
  );
}

export const FLOATING_OPERATIONAL_HEADER_HEIGHT = 72;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: colors.background.elevated,
  },
  logo: {
    position: 'absolute',
    left: spacing.md,
    width: 54,
    height: 54,
    zIndex: 2,
  },
  container: {
    backgroundColor: colors.background.elevated,
    paddingLeft: 92,
    paddingRight: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  userBlock: {
    flex: 1,
  },
  userName: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  logoutBtn: {
    paddingVertical: 2,
    paddingHorizontal: 0,
  },
  logoutText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  eventBlock: {
    flex: 1,
    gap: 2,
  },
  eventLabel: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  eventName: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
