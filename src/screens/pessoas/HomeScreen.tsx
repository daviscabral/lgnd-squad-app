import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

import { useAuthStore } from '@/store/auth.store';
import { useEventoStore } from '@/store/evento.store';
import { meService } from '@/services/me.service';
import { checkinService } from '@/services/checkin.service';
import { eventoService } from '@/services/evento.service';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

function faseLabel(fase: string): string {
  if (fase === 'em_andamento') return 'EM ANDAMENTO';
  if (fase === 'encerrado')    return 'ENCERRADO';
  return 'PRÉ-EVENTO';
}
function faseBannerStyle(fase: string) {
  if (fase === 'em_andamento') return { backgroundColor: 'rgba(0,200,81,0.1)', borderLeftColor: colors.status.active };
  if (fase === 'encerrado')    return { backgroundColor: 'rgba(108,117,125,0.15)', borderLeftColor: colors.status.out };
  return {};
}
function faseTextStyle(fase: string) {
  if (fase === 'em_andamento') return { color: colors.status.active };
  if (fase === 'encerrado')    return { color: colors.status.out };
  return {};
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuthStore();
  const { eventoAtivo, setEventoAtivo } = useEventoStore();

  const { data: qrData, isLoading: qrLoading } = useQuery({
    queryKey: ['me', 'qrcode'],
    queryFn: meService.qrcode,
    staleTime: Infinity,
  });

  const { data: eventoAtivoData } = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    enabled: !eventoAtivo,
  });
  useEffect(() => {
    if (eventoAtivoData) setEventoAtivo(eventoAtivoData);
  }, [eventoAtivoData]);

  const { data: estadoData, isLoading: estadoLoading } = useQuery({
    queryKey: ['checkin', 'estado', eventoAtivo?.id],
    queryFn: () => checkinService.estado(eventoAtivo!.id),
    enabled: !!eventoAtivo,
    refetchInterval: 30_000,
  });

  const estado = estadoData?.estado ?? 'OUT';

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>LGND SQUAD</Text>
          <Text style={styles.headerName}>{user?.nome?.split(' ')[0] ?? '—'}</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>
      </View>

      {/* Evento ativo */}
      {eventoAtivo && (
        <View style={[styles.eventoBanner, faseBannerStyle(eventoAtivo.fase)]}>
          <Text style={[styles.eventoLabel, faseTextStyle(eventoAtivo.fase)]}>
            {faseLabel(eventoAtivo.fase)}
          </Text>
          <Text style={styles.eventoNome}>{eventoAtivo.nome}</Text>
        </View>
      )}

      {/* Credencial */}
      <Card style={styles.credencial}>
        <View style={styles.credencialHeader}>
          <View style={styles.credencialBrand}>
            <View style={styles.fireEmblem}>
              <Text style={styles.fireEmblemText}>FIRE</Text>
            </View>
            <View>
              <Text style={styles.credencialTitle}>LGND SQUAD</Text>
              <Text style={styles.credencialSubtitle}>CREDENCIAL OPERACIONAL</Text>
            </View>
          </View>
          <StatusBadge status={estado === 'IN' ? 'IN' : 'OUT'} />
        </View>

        <View style={styles.divider} />

        <View style={styles.volInfo}>
          <View style={styles.volInfoLeft}>
            <Text style={styles.volNome}>{user?.nome ?? '—'}</Text>
            {!!user?.numero_legendario && (
              <Text style={styles.volLegend}>Nº {user.numero_legendario}</Text>
            )}
            {!!user?.profissao && (
              <Text style={styles.volProfissao}>{user.profissao}</Text>
            )}
          </View>

          <View style={styles.qrContainer}>
            {qrLoading || !qrData ? (
              <View style={styles.qrPlaceholder}>
                <ActivityIndicator color={colors.brand.primary} />
              </View>
            ) : (
              <QRCode
                value={qrData.payload}
                size={96}
                color={colors.text.primary}
                backgroundColor={colors.background.surface}
              />
            )}
          </View>
        </View>

        <View style={styles.credencialFooter}>
          <Text style={styles.credencialFooterText}>
            Apresente este QR code na portaria para registro de entrada e saída.
          </Text>
        </View>
      </Card>

      {eventoAtivo && !estadoLoading && (
        <View style={styles.statusRow}>
          <Text style={styles.statusInfo}>
            {estado === 'IN'
              ? 'Você está registrado como PRESENTE nesta missão.'
              : 'Você ainda não registrou entrada nesta missão.'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll:  { flex: 1, backgroundColor: colors.background.primary },
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  headerLabel: {
    fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 2,
  },
  headerName: { fontSize: 22, fontWeight: '700', color: colors.text.primary },
  logoutBtn:  { padding: spacing.xs },
  logoutText: { color: colors.text.muted, fontSize: 13 },

  eventoBanner: {
    backgroundColor: 'rgba(200,16,46,0.1)',
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.brand.primary,
  },
  eventoLabel: {
    fontSize: 10, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1.5,
  },
  eventoNome: { fontSize: 15, fontWeight: '600', color: colors.text.primary, marginTop: 2 },

  credencial: { gap: spacing.md },

  credencialHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  credencialBrand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fireEmblem: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.brand.primary, alignItems: 'center', justifyContent: 'center',
  },
  fireEmblemText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  credencialTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  credencialSubtitle: {
    fontSize: 9, color: colors.text.muted, letterSpacing: 1, textTransform: 'uppercase',
  },

  divider: { height: 1, backgroundColor: colors.border },

  volInfo: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', gap: spacing.md,
  },
  volInfoLeft:  { flex: 1, gap: 4 },
  volNome:      { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  volLegend:    { fontSize: 13, color: colors.brand.primary, fontWeight: '600' },
  volProfissao: { fontSize: 12, color: colors.text.secondary },

  qrContainer: {
    backgroundColor: colors.background.surface,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  qrPlaceholder: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },

  credencialFooter: {
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm,
  },
  credencialFooterText: {
    fontSize: 11, color: colors.text.muted, textAlign: 'center', lineHeight: 16,
  },

  statusRow:  { paddingVertical: spacing.sm },
  statusInfo: {
    fontSize: 13, color: colors.text.secondary, textAlign: 'center', lineHeight: 18,
  },
});
