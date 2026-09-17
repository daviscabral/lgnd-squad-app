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
import { useNavigation } from '@react-navigation/native';
import QRCode from 'react-native-qrcode-svg';

import { useTranslation } from 'react-i18next';

import { API_URL } from '@/config/api';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useParticipantProfile } from '@/hooks/useParticipantProfile';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { maskCpf } from '@/utils/maskCpf';
import { requiresCpfForProfile } from '@/utils/profileRequirements';
import { getPendingCompletionItems } from '@/utils/homeCompletion';
import { useNetworkStore } from '@/store/network.store';

const ROLE_KEYS: Record<string, string> = {
  admin: 'role.admin',
  admin_coordenador: 'role.admin_coordenador',
  admin_fire: 'role.admin_fire',
  gestor_pedidos: 'role.gestor_pedidos',
  hakuna: 'role.hakuna',
  hakuna_atestado: 'role.hakuna_atestado',
  hakuna_certificado: 'role.hakuna_certificado',
  portaria: 'role.portaria',
  fire: 'role.fire',
  civil: 'role.civil',
  legendario: 'role.legendario',
};

const ROLE_PRIORITY = ['admin', 'admin_coordenador', 'gestor_pedidos', 'admin_fire', 'hakuna', 'hakuna_atestado', 'hakuna_certificado', 'portaria', 'fire', 'legendario', 'civil'] as const;

function resolveDisplayRoleKey(roles: string[] | undefined, fallback: string): string {
  const allRoles = roles?.length ? roles : [fallback];

  for (const currentRole of ROLE_PRIORITY) {
    if (allRoles.includes(currentRole)) {
      return ROLE_KEYS[currentRole] ?? currentRole;
    }
  }

  return ROLE_KEYS[fallback] ?? fallback;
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

  const apiUrl = API_URL;
  const baseUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
}

export function HomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const isOffline = useNetworkStore((state) => state.isOffline);
  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    checkinEstado,
    checkinEstadoQuery,
    refreshContext,
  } = useOperationalContext({ withCheckinState: true });
  const { participant, qrCode, qrCodeQuery, refreshProfile } = useParticipantProfile({ withQrCode: true });
  const estado = checkinEstado;
  const estadoLoading = checkinEstadoQuery.isLoading;
  const shouldRequireCpf = requiresCpfForProfile({
    tipoPessoa: participant?.tipo_pessoa,
    role: participant?.role,
    documentoTipo: participant?.documento_tipo,
    pais: participant?.end_pais,
  });
  const displayRole = t(resolveDisplayRoleKey(participant?.roles, participant?.role ?? 'civil'));
  const photoUrl = resolvePhotoUrl(participant?.foto);
  const pendingCompletion = getPendingCompletionItems(participant ?? null);
  const primaryPendingItem = pendingCompletion[0];
  const remainingPendingItems = pendingCompletion.slice(1);
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: async () => {
      await Promise.all([refreshContext(), refreshProfile()]);
    },
  });

  const visualItemSize = Math.floor((screenWidth - spacing.lg * 2 - spacing.md * 2 - spacing.md) / 2);

  return (
    <View style={styles.screen}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
      />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        style={styles.scroll}
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <Card style={styles.credencial}>
          <View style={styles.credencialHeader}>
            <View style={styles.credencialBrand}>
              <View>
                <Text style={styles.credencialTitle}>LGND SQUAD</Text>
                <Text style={styles.credencialSubtitle}>{t('home.credential_subtitle')}</Text>
              </View>
            </View>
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
                  <Text style={styles.pessoaLegenda}>LGND {participant.numero_legendario}</Text>
                )}
                {!!participant?.numero_squad && (
                  <Text style={styles.pessoaLegenda}>LGND Squad {participant.numero_squad}</Text>
                )}
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{displayRole}</Text>
                </View>
              </View>
            </View>

            {!!participant && (
              <View style={styles.infoBlock}>
                {!!participant.profissao && <InfoRow label={t('home.field_profession')} value={participant.profissao} />}
                {!!participant.telefone && <InfoRow label={t('home.field_phone')} value={participant.telefone} />}
                {!!participant.email && <InfoRow label={t('home.field_email')} value={participant.email} />}
                {shouldRequireCpf && !!participant.cpf && <InfoRow label={t('home.field_cpf')} value={maskCpf(participant.cpf)} />}
                {!shouldRequireCpf && !!participant.documento_tipo && (
                  <InfoRow
                    label={t('home.field_document')}
                    value={[participant.documento_tipo, participant.documento_numero].filter(Boolean).join(' • ')}
                  />
                )}
              </View>
            )}

            <View style={styles.credencialFooter}>
              <Text style={styles.credencialFooterText}>{t('home.qr_hint')}</Text>
            </View>
          </View>
        </Card>

        {!!primaryPendingItem && (
          <Card style={styles.completionCard}>
            <View>
              <Text style={styles.sectionEyebrow}>{t('home.registration_section')}</Text>
              <Text style={styles.completionTitle}>{t('home.completion_pending_title')}</Text>
              <Text style={styles.completionIntro}>{t('home.completion_pending_body')}</Text>
            </View>

            <View style={styles.nextStepBox}>
              <Text style={styles.nextStepLabel}>{t('home.next_step_label')}</Text>
              <Text style={styles.nextStepTitle}>{t(primaryPendingItem.titleKey)}</Text>
              <Text style={styles.nextStepText}>
                {t(primaryPendingItem.summaryKey, primaryPendingItem.summaryOptions)}
              </Text>
              <Button
                label={t('home.open_registration')}
                variant="secondary"
                size="sm"
                fullWidth
                style={styles.completionButton}
                onPress={() => navigation.navigate('Cadastro')}
              />
            </View>

            {remainingPendingItems.length > 0 && (
              <View style={styles.remainingBox}>
                <Text style={styles.remainingTitle}>{t('home.remaining_title')}</Text>
                {remainingPendingItems.map((item) => (
                  <View key={item.key} style={styles.remainingRow}>
                    <View style={styles.remainingDot} />
                    <View style={styles.remainingTextBlock}>
                      <Text style={styles.remainingItemTitle}>{t(item.titleKey)}</Text>
                      <Text style={styles.remainingItemText}>{t(item.summaryKey, item.summaryOptions)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>
        )}

        {eventoAtivo && !estadoLoading && (
          <View style={styles.statusRow}>
            <Text style={styles.statusInfo}>
              {estado === 'IN' ? t('home.present') : t('home.not_checked_in')}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flex: 1, backgroundColor: colors.background.primary },
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },

  credencial: { gap: spacing.md },
  credencialBody: { gap: spacing.md },
  credencialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  credencialBrand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  credencialTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  credencialSubtitle: {
    fontSize: 9,
    color: colors.text.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  divider: { height: 1, backgroundColor: colors.border },
  credencialVisualRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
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
  pessoaInfoLeft: { gap: 4 },
  pessoaNome: { fontSize: 20, fontWeight: '700', color: colors.text.primary },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  pessoaLegenda: { fontSize: 13, color: colors.brand.primary, fontWeight: '600' },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(200,16,46,0.12)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1 },
  infoBlock: { gap: 0 },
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
  credencialFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  credencialFooterText: {
    fontSize: 11,
    color: colors.text.muted,
    textAlign: 'center',
    lineHeight: 16,
  },

  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  completionCard: { gap: spacing.md },
  completionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 2,
  },
  completionIntro: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  nextStepBox: {
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.35)',
    borderRadius: 8,
    padding: spacing.md,
    gap: spacing.sm,
  },
  nextStepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brand.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  nextStepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
  },
  nextStepText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  remainingBox: {
    gap: spacing.sm,
  },
  remainingTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text.primary,
  },
  remainingRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  remainingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brand.accent,
    marginTop: 7,
  },
  remainingTextBlock: {
    flex: 1,
    gap: 2,
  },
  remainingItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text.primary,
  },
  remainingItemText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.text.secondary,
  },
  completionButton: {
    marginTop: spacing.xs,
  },

  statusRow: { paddingVertical: spacing.sm },
  statusInfo: {
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
