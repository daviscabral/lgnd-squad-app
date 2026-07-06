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
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { maskCpf } from '@/utils/maskCpf';
import { requiresCpfForProfile } from '@/utils/profileRequirements';
import { AuthUser } from '@/store/auth.store';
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

type CompletionCard = {
  key: string;
  titleKey: string;
  tone: 'complete' | 'pending';
  summaryKey: string;
  summaryOptions?: Record<string, unknown>;
  buttonLabelKey?: string;
};

function resolveDisplayRoleKey(roles: string[] | undefined, fallback: string): string {
  const allRoles = roles?.length ? roles : [fallback];

  for (const currentRole of ROLE_PRIORITY) {
    if (allRoles.includes(currentRole)) {
      return ROLE_KEYS[currentRole] ?? currentRole;
    }
  }

  return ROLE_KEYS[fallback] ?? fallback;
}

function filled(value: string | undefined | null): boolean {
  return !!String(value ?? '').trim();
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

function faseLabelKey(fase: string): string {
  if (fase === 'em_andamento') return 'event.phase.in_progress';
  if (fase === 'encerrado') return 'event.phase.closed';
  return 'event.phase.pre';
}

function faseBannerStyle(fase: string) {
  if (fase === 'em_andamento') return { backgroundColor: 'rgba(0,200,81,0.1)', borderLeftColor: colors.status.active };
  if (fase === 'encerrado') return { backgroundColor: 'rgba(108,117,125,0.15)', borderLeftColor: colors.status.out };
  return {};
}

function faseTextStyle(fase: string) {
  if (fase === 'em_andamento') return { color: colors.status.active };
  if (fase === 'encerrado') return { color: colors.status.out };
  return {};
}

function buildCompletionCards(participant: AuthUser | null): CompletionCard[] {
  if (!participant) {
    return [];
  }

  const isLegendario = (participant.tipo_pessoa ?? participant.role) === 'legendario';
  const shouldRequireCpf = requiresCpfForProfile({
    tipoPessoa: participant.tipo_pessoa,
    role: participant.role,
    documentoTipo: participant.documento_tipo,
    pais: participant.end_pais,
  });
  const isForeign = (() => {
    const pais = (participant.end_pais ?? '').trim().toLowerCase();
    return pais !== '' && !['brasil', 'br', 'brazil'].includes(pais);
  })();
  const accountOk = filled(participant.nome)
    && filled(participant.email)
    && filled(participant.telefone)
    && (!isLegendario || ((shouldRequireCpf ? filled(participant.cpf) : filled(participant.documento_numero)) && filled(participant.numero_legendario)));
  const addressOk = isForeign
    ? filled(participant.end_cidade)
    : [
        participant.end_cep,
        participant.end_rua,
        participant.end_numero,
        participant.end_bairro,
        participant.end_cidade,
        participant.end_estado,
      ].every(filled);
  const healthOk = [
    participant.contato_emerg_nome,
    participant.contato_emerg_tel,
    participant.contato_emerg_parentesco,
    participant.peso,
    participant.altura,
  ].every(filled);
  const documentos = (participant.documentos_fire ?? []).filter(
    (documento) => documento.tipo !== 'certidao_antecedentes',
  );
  const documentsRequired = isLegendario && documentos.length > 0;
  const pendingDocuments = documentos.filter((documento) => documento.requer_envio);
  const documentsOk = !documentsRequired || pendingDocuments.length === 0;

  return [
    {
      key: 'account',
      titleKey: 'home.card_basic',
      tone: accountOk ? 'complete' : 'pending',
      summaryKey: accountOk ? 'home.basic_ok' : isLegendario ? (shouldRequireCpf ? 'home.basic_pending_legendario' : 'home.basic_pending_legendario_foreign') : 'home.basic_pending',
      buttonLabelKey: accountOk ? undefined : 'home.basic_btn',
    },
    {
      key: 'address',
      titleKey: 'home.card_address',
      tone: addressOk ? 'complete' : 'pending',
      summaryKey: addressOk ? 'home.address_ok' : (isForeign ? 'home.address_pending_foreign' : 'home.address_pending'),
      buttonLabelKey: addressOk ? undefined : 'home.address_btn',
    },
    {
      key: 'health',
      titleKey: 'home.card_health',
      tone: healthOk ? 'complete' : 'pending',
      summaryKey: healthOk ? 'home.health_ok' : 'home.health_pending',
      buttonLabelKey: healthOk ? undefined : 'home.health_btn',
    },
    {
      key: 'documents',
      titleKey: 'home.card_documents',
      tone: documentsOk ? 'complete' : 'pending',
      summaryKey: !documentsRequired ? 'home.docs_not_required' : documentsOk ? 'home.docs_ok' : 'home.docs_pending',
      summaryOptions: !documentsRequired || documentsOk ? undefined : { count: pendingDocuments.length },
      buttonLabelKey: documentsOk ? undefined : 'home.docs_btn',
    },
  ];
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
  const isFire = eventoAtivo?.tipo === 'fire';
  const shouldRequireCpf = requiresCpfForProfile({
    tipoPessoa: participant?.tipo_pessoa,
    role: participant?.role,
    documentoTipo: participant?.documento_tipo,
    pais: participant?.end_pais,
  });
  const displayRole = t(resolveDisplayRoleKey(participant?.roles, participant?.role ?? 'civil'));
  const photoUrl = resolvePhotoUrl(participant?.foto);
  const completion = buildCompletionCards(participant ?? null);
  const completedCount = completion.filter((item) => item.tone === 'complete').length;
  const completionPercent = completion.length > 0 ? Math.round((completedCount / completion.length) * 100) : 0;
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
        {eventoAtivo && (
          <View style={[styles.eventoBanner, faseBannerStyle(eventoAtivo.fase)]}>
            <Text style={[styles.eventoLabel, faseTextStyle(eventoAtivo.fase)]}>
              {t(faseLabelKey(eventoAtivo.fase))}
              {isFire ? `  •  ${t('checkin.fire_badge')}` : ''}
            </Text>
          </View>
        )}

        <Card style={styles.credencial}>
          <View style={styles.credencialHeader}>
            <View style={styles.credencialBrand}>
              <View>
                <Text style={styles.credencialTitle}>LGND SQUAD</Text>
                <Text style={styles.credencialSubtitle}>{t('home.credential_subtitle')}</Text>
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

        <Card style={styles.completionCard}>
          <View style={styles.completionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>{t('home.registration_section')}</Text>
              <Text style={styles.completionTitle}>{t('home.completion_title')}</Text>
            </View>
            <View style={styles.completionBadge}>
              <Text style={styles.completionBadgeText}>{completionPercent}%</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${completionPercent}%` }]} />
          </View>

          <Text style={styles.completionSummary}>
            {t('home.blocks_completed', { completed: completedCount, total: completion.length })}
          </Text>

          <View style={styles.completionGrid}>
            {completion.map((item) => (
              <Card key={item.key} style={styles.completionItem}>
                <View style={styles.completionItemHeader}>
                  <Text style={styles.completionItemTitle}>{t(item.titleKey)}</Text>
                  <View
                    style={[
                      styles.completionPill,
                      item.tone === 'complete' ? styles.completionPillComplete : styles.completionPillPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.completionPillText,
                        item.tone === 'complete' ? styles.completionPillTextComplete : styles.completionPillTextPending,
                      ]}
                    >
                      {item.tone === 'complete' ? t('home.card_complete') : t('home.card_pending')}
                    </Text>
                  </View>
                </View>

                <Text style={styles.completionItemText}>{t(item.summaryKey, item.summaryOptions)}</Text>

                {!!item.buttonLabelKey && (
                  <Button
                    label={t(item.buttonLabelKey)}
                    variant="secondary"
                    size="sm"
                    fullWidth
                    style={styles.completionButton}
                    onPress={() => navigation.navigate('Cadastro')}
                  />
                )}
              </Card>
            ))}
          </View>
        </Card>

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

  eventoBanner: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.08)',
  },
  eventoLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: colors.brand.primary,
  },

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
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  completionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 2,
  },
  completionBadge: {
    minWidth: 64,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: 'rgba(245,166,35,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.35)',
    alignItems: 'center',
  },
  completionBadgeText: {
    color: colors.brand.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.background.elevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.brand.primary,
  },
  completionSummary: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  completionGrid: { gap: spacing.sm },
  completionItem: {
    gap: spacing.sm,
    backgroundColor: colors.background.elevated,
  },
  completionItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  completionItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
    flex: 1,
  },
  completionPill: {
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  completionPillComplete: {
    backgroundColor: 'rgba(0,200,81,0.12)',
  },
  completionPillPending: {
    backgroundColor: 'rgba(245,166,35,0.12)',
  },
  completionPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  completionPillTextComplete: {
    color: colors.status.active,
  },
  completionPillTextPending: {
    color: colors.brand.accent,
  },
  completionItemText: {
    fontSize: 13,
    lineHeight: 18,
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
