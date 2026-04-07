import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useEventoStore } from '@/store/evento.store';
import { meService, Missao } from '@/services/me.service';
import { eventoService } from '@/services/evento.service';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface NotifItem {
  id: string;
  icon: string;
  iconColor: string;
  title: string;
  body: string;
  tag: string;
  tagColor: string;
}

function buildNotifs(
  fase: string | undefined,
  eventoNome: string | undefined,
  missoes: Missao[],
): NotifItem[] {
  const items: NotifItem[] = [];

  if (fase === 'em_andamento') {
    items.push({
      id: 'fase_andamento',
      icon: 'flag-checkered',
      iconColor: colors.status.active,
      title: 'Missão em andamento',
      body: eventoNome ?? 'Evento ativo',
      tag: 'EVENTO',
      tagColor: colors.status.active,
    });
  } else if (fase === 'encerrado') {
    items.push({
      id: 'fase_encerrado',
      icon: 'flag-off',
      iconColor: colors.status.out,
      title: 'Missão encerrada',
      body: eventoNome ?? 'Evento encerrado',
      tag: 'EVENTO',
      tagColor: colors.status.out,
    });
  } else if (fase === 'pre_evento') {
    items.push({
      id: 'fase_pre',
      icon: 'clock-outline',
      iconColor: colors.brand.accent,
      title: 'Aguardando início',
      body: eventoNome ? `${eventoNome} ainda não começou.` : 'Nenhuma missão ativa.',
      tag: 'EVENTO',
      tagColor: colors.brand.accent,
    });
  }

  const ativas = missoes.filter((m) => m.status === 'ATIVA');
  ativas.forEach((m) => {
    items.push({
      id: `missao_${m.id}`,
      icon: 'clipboard-alert-outline',
      iconColor: colors.brand.primary,
      title: m.titulo,
      body: `Equipe: ${m.equipe_nome}`,
      tag: 'TAREFA',
      tagColor: colors.brand.primary,
    });
  });

  return items;
}

export function NotificacoesScreen() {
  const { eventoAtivo, setEventoAtivo } = useEventoStore();

  const { data: eventoAtivoData } = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    enabled: !eventoAtivo,
  });
  useEffect(() => {
    if (eventoAtivoData) setEventoAtivo(eventoAtivoData);
  }, [eventoAtivoData]);

  const { data: missoes = [], isLoading } = useQuery({
    queryKey: ['me', 'missoes', eventoAtivo?.id],
    queryFn: () => meService.missoes(eventoAtivo?.id),
    enabled: !!eventoAtivo,
    refetchInterval: 60_000,
  });

  const notifs = buildNotifs(eventoAtivo?.fase, eventoAtivo?.nome, missoes);

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Notificações" subtitle={eventoAtivo?.nome} />
      <ScrollView contentContainerStyle={styles.content}>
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

        {notifs.map((n) => (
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
