import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

import { useAuthStore } from '@/store/auth.store';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useParticipantProfile } from '@/hooks/useParticipantProfile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { api } from '@/services/api';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  admin_fire: 'Admin FIRE',
  portaria: 'Portaria',
  fire: 'FIRE',
  voluntario: 'Pessoa',
  civil: 'Civil',
  legendario: 'Legendário',
};

const ROLE_PRIORITY = ['admin', 'admin_fire', 'portaria', 'fire', 'legendario', 'civil', 'voluntario'] as const;

function resolveDisplayRole(roles: string[] | undefined, fallback: string): string {
  const allRoles = roles?.length ? roles : [fallback];

  for (const currentRole of ROLE_PRIORITY) {
    if (allRoles.includes(currentRole)) {
      return ROLE_LABELS[currentRole] ?? currentRole;
    }
  }

  return ROLE_LABELS[fallback] ?? fallback;
}

function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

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
  const logout = useAuthStore((state) => state.logout);
  const { eventoAtivo, checkinEstado, checkinEstadoQuery } = useOperationalContext({ withCheckinState: true });
  const { participant, qrCode, qrCodeQuery } = useParticipantProfile({ withQrCode: true });
  const estado = checkinEstado;
  const estadoLoading = checkinEstadoQuery.isLoading;
  const displayRole = resolveDisplayRole(participant?.roles, participant?.role ?? 'voluntario');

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
          <Text style={styles.headerName}>{participant?.nome?.split(' ')[0] ?? '—'}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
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

        <View style={styles.pessoaInfo}>
          <View style={styles.pessoaInfoLeft}>
            <Text style={styles.pessoaNome}>{participant?.nome ?? '—'}</Text>
            {!!participant?.numero_legendario && (
              <Text style={styles.pessoaLegenda}>Nº {participant.numero_legendario}</Text>
            )}
            {!!participant?.profissao && (
              <Text style={styles.pessoaProfissao}>{participant.profissao}</Text>
            )}
          </View>

          <View style={styles.qrContainer}>
            {qrCodeQuery.isLoading || !qrCode ? (
              <View style={styles.qrPlaceholder}>
                <ActivityIndicator color={colors.brand.primary} />
              </View>
            ) : (
              <QRCode
                value={qrCode.payload}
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

      {!!participant && (
        <Card style={styles.profileCard}>
          <Text style={styles.sectionLabel}>PARTICIPANTE</Text>

          <View style={styles.profileHeader}>
            <View style={styles.profileIdentity}>
              <Text style={styles.profileName}>{participant.nome}</Text>
              {!!participant.numero_legendario && (
                <Text style={styles.profileLegend}>Nº {participant.numero_legendario}</Text>
              )}
            </View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{displayRole}</Text>
            </View>
          </View>

          {!!participant.profissao && <InfoRow label="Profissão" value={participant.profissao} />}
          {!!participant.telefone && <InfoRow label="Telefone" value={participant.telefone} />}
          {!!participant.cpf && <InfoRow label="CPF" value={maskCpf(participant.cpf)} />}
        </Card>
      )}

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

  pessoaInfo: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', gap: spacing.md,
  },
  pessoaInfoLeft:  { flex: 1, gap: 4 },
  pessoaNome:      { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  pessoaLegenda:   { fontSize: 13, color: colors.brand.primary, fontWeight: '600' },
  pessoaProfissao: { fontSize: 12, color: colors.text.secondary },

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

  profileCard: { gap: spacing.sm },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  profileIdentity: { flex: 1, gap: 4 },
  profileName: { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  profileLegend: { fontSize: 13, fontWeight: '600', color: colors.brand.primary },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(200,16,46,0.12)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoLabel: { fontSize: 13, color: colors.text.secondary },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.md,
  },

  statusRow:  { paddingVertical: spacing.sm },
  statusInfo: {
    fontSize: 13, color: colors.text.secondary, textAlign: 'center', lineHeight: 18,
  },
});

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}
