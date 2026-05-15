import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useOperationalContext, OperationalAlert } from '@/hooks/useOperationalContext';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useNetworkStore } from '@/store/network.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

export function NotificacoesScreen() {
  const insets = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const { eventoAtivo, eventosDisponiveis, selectEventoAtivo, alerts, missoesQuery, refreshContext } = useOperationalContext({ withMissions: true });
  const notifs = alerts;
  const isLoading = missoesQuery.isLoading && notifs.length === 0;
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: refreshContext,
  });

  return (
    <View style={styles.flex}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
      />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[styles.content, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.lg }]}
      >
        {isLoading && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brand.primary} size="large" />
          </View>
        )}

        {!isLoading && notifs.length === 0 && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="bell-off-outline" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>Sem notificações</Text>
            <Text style={styles.emptyText}>
              Nenhum alerta ou tarefa pendente no momento.
            </Text>
          </View>
        )}

        {notifs.map((n: OperationalAlert) => (
          <Card key={n.id} style={styles.notifCard}>
            <View style={styles.notifRow}>
              <View style={[styles.notifIcon, { backgroundColor: `${n.iconColor}18` }]}>
                <MaterialCommunityIcons name={n.icon as any} size={22} color={n.iconColor} />
              </View>
              <View style={styles.notifBody}>
                <View style={styles.notifTop}>
                  <Text style={styles.notifTitle}>{n.title}</Text>
                  <View style={[styles.notifTag, { backgroundColor: `${n.tagColor}20` }]}>
                    <Text style={[styles.notifTagText, { color: n.tagColor }]}>{n.tag}</Text>
                  </View>
                </View>
                <Text style={styles.notifDesc}>{n.body}</Text>
              </View>
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.sm },
  center:  { paddingTop: spacing.xxl, alignItems: 'center' },

  emptyBox: {
    alignItems: 'center', justifyContent: 'center',
    paddingTop: spacing.xxl, gap: spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  emptyText:  {
    fontSize: 14, color: colors.text.secondary, textAlign: 'center',
    lineHeight: 20, paddingHorizontal: spacing.lg,
  },

  notifCard: {},
  notifRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  notifIcon: {
    width: 42, height: 42, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  notifBody: { flex: 1, gap: 4 },
  notifTop:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  notifTitle: { fontSize: 14, fontWeight: '600', color: colors.text.primary, flex: 1 },
  notifTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  notifTagText: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  notifDesc: { fontSize: 13, color: colors.text.secondary, lineHeight: 18 },
});
