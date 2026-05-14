import React from 'react';
import { Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventSelector } from '@/components/ui/EventSelector';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface FloatingOperationalHeaderProps {
  eventoAtivo?: Evento | null;
  eventosDisponiveis?: Evento[];
  onSelectEvento?: (evento: Evento) => void;
  missionAlertBadge?: string;
  missionAlertLabelByEventId?: Record<number, string | null | undefined>;
  /** When set, shows a static page title instead of the event selector. */
  title?: string;
}

export function FloatingOperationalHeader({
  eventoAtivo = null,
  eventosDisponiveis = [],
  onSelectEvento = () => {},
  missionAlertBadge,
  missionAlertLabelByEventId,
  title,
}: FloatingOperationalHeaderProps) {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const isOffline = useNetworkStore((state) => state.isOffline);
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
    <View style={[styles.wrap, { paddingTop: insets.top, minHeight: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT }]}>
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
          {title ? (
            <Text style={styles.pageTitle}>{title}</Text>
          ) : (
            <View style={styles.eventBlock}>
              <EventSelector
                events={eventosDisponiveis}
                selectedEventId={eventoAtivo?.id ?? null}
                onSelect={onSelectEvento}
                compact
                compactPlaceholder="Sem missão ativa"
                compactAlertBadge={missionAlertBadge}
                alertLabelByEventId={missionAlertLabelByEventId}
              />
            </View>
          )}
        </View>

        {isOffline && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText}>Sem internet. Exibindo dados em cache.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export const FLOATING_OPERATIONAL_HEADER_HEIGHT = 118;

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
    width: 65,
    height: 65,
    zIndex: 2,
  },
  container: {
    backgroundColor: colors.background.elevated,
    paddingLeft: 92,
    paddingRight: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  userBlock: {
    flex: 1,
    paddingLeft: 5,
  },
  userName: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  logoutBtn: {
    paddingVertical: 2,
    paddingHorizontal: 0,
    paddingRight: 5,
  },
  logoutText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  eventBlock: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
    paddingLeft: 5,
  },
  offlineBanner: {
    marginTop: 2,
    marginLeft: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#B3261E',
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  offlineBannerText: {
    color: '#FFF5F5',
    fontSize: 11,
    fontWeight: '700',
  },
});
