import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { missaoHumanitariaService, CandidaturaStatus } from '@/services/missaoHumanitaria.service';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';

export function MissaoStatusScreen(): React.JSX.Element {
  const navigation = useNavigation<any>();
  const { t } = useTranslation();

  const statusConfig: Record<
    CandidaturaStatus,
    { label: string; color: string; icon: string; message: string }
  > = {
    rascunho:   { label: t('prontidao.status.rascunho.label'),   color: colors.text.muted,      icon: '✏️', message: t('prontidao.status.rascunho.message') },
    enviado:    { label: t('prontidao.status.enviado.label'),    color: colors.brand.accent,    icon: '📤', message: t('prontidao.status.enviado.message') },
    em_analise: { label: t('prontidao.status.em_analise.label'), color: colors.brand.accent,    icon: '🔍', message: t('prontidao.status.em_analise.message') },
    aprovado:   { label: t('prontidao.status.aprovado.label'),   color: colors.status.active,   icon: '✅', message: t('prontidao.status.aprovado.message') },
    reprovado:  { label: t('prontidao.status.reprovado.label'),  color: colors.status.critical, icon: '❌', message: t('prontidao.status.reprovado.message') },
    cancelado:  { label: t('prontidao.status.cancelado.label'),  color: colors.text.muted,      icon: '🚫', message: t('prontidao.status.cancelado.message') },
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['missao-humanitaria-candidatura'],
    queryFn:  () => missaoHumanitariaService.getCandidatura(),
    staleTime: 60_000,
  });

  const candidatura = data?.candidatura;
  const status      = candidatura?.status ?? 'rascunho';
  const config      = statusConfig[status];

  const canEdit = status === 'rascunho' || status === 'enviado';

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  if (error || !candidatura) {
    return (
      <View style={[styles.container, styles.center]}>
        <ScreenHeader title={t('prontidao.status.title')} />
        <Text style={styles.emptyText}>
          {t('prontidao.status.not_started')}
        </Text>
        <Button
          label={t('prontidao.status.start_cta')}
          onPress={() => navigation.navigate('MissaoForm', { step: 1 })}
          style={{ marginTop: spacing.md }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('prontidao.status.title')} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.statusCard, { borderColor: config.color }]}>
          <Text style={styles.statusIcon}>{config.icon}</Text>
          <Text style={[styles.statusLabel, { color: config.color }]}>{config.label}</Text>
          <Text style={styles.statusMessage}>{config.message}</Text>
        </View>

        {candidatura.disponibilidade_inicio ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t('prontidao.status.availability_period')}</Text>
            <Text style={styles.infoValue}>
              {candidatura.disponibilidade_inicio} → {candidatura.disponibilidade_fim}
            </Text>
          </View>
        ) : null}

        <View style={styles.docsCard}>
          <Text style={styles.infoTitle}>{t('prontidao.status.documents_sent')}</Text>
          {data?.documentos && data.documentos.length > 0 ? (
            data.documentos.map(doc => (
              <View key={doc.tipo} style={styles.docRow}>
                <Text style={styles.docTipo}>{doc.tipo}</Text>
                <Text
                  style={[
                    styles.docStatus,
                    {
                      color:
                        doc.status === 'valido'
                          ? colors.status.active
                          : doc.status === 'invalido'
                          ? colors.status.critical
                          : colors.brand.accent,
                    },
                  ]}
                >
                  {doc.status}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyDocs}>{t('prontidao.status.no_documents')}</Text>
          )}
        </View>

        {candidatura.observacoes_admin ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t('prontidao.status.leadership_message')}</Text>
            <Text style={styles.infoValue}>{candidatura.observacoes_admin}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {canEdit && (
            <Button
              label={t('prontidao.status.edit_cta')}
              onPress={() => navigation.navigate('MissaoForm', { step: 1 })}
              variant="secondary"
              fullWidth
            />
          )}
          <Button
            label={t('prontidao.status.refresh_cta')}
            onPress={() => refetch()}
            variant="ghost"
            fullWidth
          />
        </View>

        <Text style={styles.updatedAt}>
          {t('prontidao.status.last_updated')} {candidatura.updated_at.slice(0, 16).replace('T', ' ')}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  statusCard: {
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: colors.background.surface,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusIcon: {
    fontSize: 40,
  },
  statusLabel: {
    fontSize: 20,
    fontWeight: '800',
  },
  statusMessage: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  infoCard: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  infoTitle: {
    color: colors.text.muted,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoValue: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  docsCard: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  docRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  docTipo: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  docStatus: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyDocs: {
    color: colors.text.muted,
    fontSize: 13,
  },
  emptyText: {
    color: colors.text.secondary,
    fontSize: 15,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
  updatedAt: {
    color: colors.text.muted,
    fontSize: 11,
    textAlign: 'center',
  },
});
