import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useParticipantProfile } from '@/hooks/useParticipantProfile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, FLOATING_OPERATIONAL_HEADER_HEIGHT } from '@/components/ui/FloatingOperationalHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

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

function initials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function resolvePhotoUrl(path: string | undefined): string | null {
  const raw = (path ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080/api/v1';
  const baseUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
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
  const { width: screenWidth } = useWindowDimensions();
  const { eventoAtivo, eventosDisponiveis, selectEventoAtivo, checkinEstado, checkinEstadoQuery } = useOperationalContext({ withCheckinState: true });
  const { participant, qrCode, qrCodeQuery } = useParticipantProfile({ withQrCode: true });
  const estado = checkinEstado;
  const estadoLoading = checkinEstadoQuery.isLoading;
  const displayRole = resolveDisplayRole(participant?.roles, participant?.role ?? 'voluntario');
  const photoUrl = resolvePhotoUrl(participant?.foto);

  // screen padding (spacing.lg * 2) + card padding (spacing.md * 2) + gap between items (spacing.md)
  const visualItemSize = Math.floor((screenWidth - spacing.lg * 2 - spacing.md * 2 - spacing.md) / 2);

  return (
    <View style={styles.screen}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT + spacing.md, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        {eventoAtivo && (
          <View style={[styles.eventoBanner, faseBannerStyle(eventoAtivo.fase)]}>
            <Text style={[styles.eventoLabel, faseTextStyle(eventoAtivo.fase)]}>
              {faseLabel(eventoAtivo.fase)}
            </Text>
            <Text style={styles.eventoNome}>{eventoAtivo.nome}</Text>
          </View>
        )}

        <Card style={styles.credencial}>
          <View style={styles.credencialHeader}>
            <View style={styles.credencialBrand}>
              <View>
                <Text style={styles.credencialTitle}>LGND SQUAD</Text>
                <Text style={styles.credencialSubtitle}>CREDENCIAL OPERACIONAL</Text>
              </View>
            </View>
            <StatusBadge status={estado === 'IN' ? 'IN' : 'OUT'} />
          </View>

          <View style={styles.divider} />

          <View style={styles.credencialBody}>
            <View style={styles.credencialVisualRow}>
              <View style={[styles.avatarContainer, { width: visualItemSize, height: visualItemSize }]}>
                {photoUrl ? (
                  <Image source={{ uri: photoUrl }} style={styles.avatarImage} resizeMode="cover" />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarFallbackText}>{initials(participant?.nome ?? '')}</Text>
                  </View>
                )}
              </View>

              <View style={[styles.qrContainer, { width: visualItemSize, height: visualItemSize }]}>
                {qrCodeQuery.isLoading || !qrCode ? (
                  <View style={styles.qrPlaceholder}>
                    <ActivityIndicator color={colors.brand.primary} />
                  </View>
                ) : (
                  <QRCode
                    value={qrCode.payload}
                    size={visualItemSize - spacing.sm * 2}
                    color={colors.text.primary}
                    backgroundColor={colors.background.surface}
                  />
                )}
              </View>
            </View>

            <View style={styles.pessoaInfoLeft}>
              <Text style={styles.pessoaNome}>{participant?.nome ?? '—'}</Text>
              <View style={styles.metaRow}>
                {!!participant?.numero_legendario && (
                  <Text style={styles.pessoaLegenda}>Nº {participant.numero_legendario}</Text>
                )}
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{displayRole}</Text>
                </View>
              </View>
            </View>

            {!!participant && (
              <View style={styles.infoBlock}>
                {!!participant.profissao && <InfoRow label="Profissão" value={participant.profissao} />}
                {!!participant.telefone && <InfoRow label="Telefone" value={participant.telefone} />}
                {!!participant.cpf && <InfoRow label="CPF" value={maskCpf(participant.cpf)} />}
              </View>
            )}

            <View style={styles.credencialFooter}>
              <Text style={styles.credencialFooterText}>
                Apresente este QR code na portaria para registro de entrada e saída.
              </Text>
            </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.primary },
  scroll:  { flex: 1, backgroundColor: colors.background.primary },
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },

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
  credencialBody: { gap: spacing.md },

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

  credencialVisualRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', gap: spacing.md,
  },
  avatarContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.primary,
  },
  avatarFallbackText: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pessoaInfoLeft:  { gap: 4 },
  pessoaNome:      { fontSize: 20, fontWeight: '700', color: colors.text.primary },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  pessoaLegenda:   { fontSize: 13, color: colors.brand.primary, fontWeight: '600' },

  qrContainer: {
    backgroundColor: colors.background.surface,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  infoBlock: { gap: 0 },

  credencialFooter: {
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm,
  },
  credencialFooterText: {
    fontSize: 11, color: colors.text.muted, textAlign: 'center', lineHeight: 16,
  },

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
