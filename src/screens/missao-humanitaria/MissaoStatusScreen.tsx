import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useMinhaCandidaturaState, useUploadDocumento } from '@/hooks/useProntidao';
import { useUserTimezone } from '@/hooks/useUserTimezone';
import { formatDate, formatDateTime } from '@/utils/date';
import { type DocumentoTipo, MissaoStatus } from '@/services/prontidao.service';
import { type ProntidaoStackParamList } from '@/navigation/ProntidaoNavigator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';

export function MissaoStatusScreen(): React.JSX.Element {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<ProntidaoStackParamList, 'MissaoStatus'>>();
  const { t } = useTranslation();
  const tz = useUserTimezone();
  const eventoId = route.params?.eventoId ?? 0;
  const internacional = route.params?.internacional;
  const missaoNome = route.params?.missaoNome;

  const statusConfig: Record<
    MissaoStatus,
    { label: string; color: string; icon: string; message: string }
  > = {
    rascunho:               { label: t('prontidao.status.rascunho.label'),              color: colors.text.muted,      icon: '✏️', message: t('prontidao.status.rascunho.message') },
    enviado:                { label: t('prontidao.status.enviado.label'),               color: colors.brand.accent,    icon: '📤', message: t('prontidao.status.enviado.message') },
    em_analise:             { label: t('prontidao.status.em_analise.label'),            color: colors.brand.accent,    icon: '🔍', message: t('prontidao.status.em_analise.message') },
    lista_espera:           { label: t('prontidao.status.lista_espera.label'),          color: colors.brand.accent,    icon: '⏳', message: t('prontidao.status.lista_espera.message') },
    aguardando_documentos:  { label: t('prontidao.status.aguardando_documentos.label'), color: colors.status.standby,  icon: '📄', message: t('prontidao.status.aguardando_documentos.message') },
    aprovado:               { label: t('prontidao.status.aprovado.label'),              color: colors.status.active,   icon: '✅', message: t('prontidao.status.aprovado.message') },
    reprovado:              { label: t('prontidao.status.reprovado.label'),             color: colors.status.critical, icon: '❌', message: t('prontidao.status.reprovado.message') },
    cancelado:              { label: t('prontidao.status.cancelado.label'),             color: colors.text.muted,      icon: '🚫', message: t('prontidao.status.cancelado.message') },
  };

  const { data, isLoading, error, refetch } = useMinhaCandidaturaState(eventoId);
  const uploadMutation = useUploadDocumento();

  const candidatura = data?.candidatura;
  const usuario     = data?.usuario;
  const status      = candidatura?.status ?? 'rascunho';
  const config      = statusConfig[status];

  const canEdit = status === 'rascunho' || status === 'enviado';
  // Use evento.internacional from the API as the source of truth; the route param
  // is only an optimistic hint used before data loads.
  const isInternacional = data?.evento?.internacional ?? internacional ?? false;
  const notProvided = t('prontidao.form.summary.not_provided');

  // Only compute upload types once we know the mission type from the API to avoid
  // briefly showing the wrong list while the query is in flight.
  const UPLOAD_TYPES: DocumentoTipo[] = data == null
    ? []
    : isInternacional
      ? ['passaporte', 'documento_identidade', 'civp', 'seguro_viagem', 'atestado_medico_missao']
      : ['atestado_medico_missao'];

  const pickFromSource = (): Promise<'gallery' | 'files' | null> =>
    new Promise((resolve) => {
      Alert.alert(
        t('profile.pick_source_title'),
        undefined,
        [
          { text: t('profile.pick_source_gallery'), onPress: () => resolve('gallery') },
          { text: t('profile.pick_source_files'), onPress: () => resolve('files') },
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
        ],
      );
    });

  const handleUpload = async (tipo: DocumentoTipo): Promise<void> => {
    const source = await pickFromSource();

    if (!source) {
      return;
    }

    let uri: string;
    let name: string;
    let mimeType: string | undefined;

    if (source === 'gallery') {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      uri = asset.uri;
      name = asset.fileName ?? `${tipo}.jpg`;
      mimeType = asset.mimeType ?? 'image/jpeg';
    } else {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      uri = asset.uri;
      name = asset.name;
      mimeType = asset.mimeType ?? undefined;
    }

    try {
      await uploadMutation.mutateAsync({
        eventoId,
        tipo,
        file: { uri, name, mimeType },
      });
      Alert.alert(t('common.success'), t('prontidao.status.upload_success'));
    } catch {
      Alert.alert(t('common.error'), t('prontidao.status.upload_error'));
    }
  };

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
        <ScreenHeader title={t('prontidao.status.title')} onBack={() => navigation.goBack()} />
        <Text style={styles.emptyText}>
          {t('prontidao.status.not_started')}
        </Text>
        <Button
          label={t('prontidao.status.start_cta')}
          onPress={() => navigation.navigate('MissaoForm', { step: 1, eventoId, internacional })}
          style={{ marginTop: spacing.md }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('prontidao.status.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {(data?.evento?.nome || missaoNome) ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t('prontidao.status.mission_label')}</Text>
            <Text style={styles.infoValue}>{data?.evento?.nome ?? missaoNome}</Text>
          </View>
        ) : null}

        <View style={[styles.statusCard, { borderColor: config.color }]}>
          <Text style={styles.statusIcon}>{config.icon}</Text>
          <Text style={[styles.statusLabel, { color: config.color }]}>{config.label}</Text>
          <Text style={styles.statusMessage}>{config.message}</Text>
        </View>

        {candidatura.disponibilidade_inicio ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t('prontidao.status.availability_period')}</Text>
            <Text style={styles.infoValue}>
              {formatDate(candidatura.disponibilidade_inicio)} → {formatDate(candidatura.disponibilidade_fim)}
            </Text>
          </View>
        ) : null}

        <View style={styles.docsCard}>
          <Text style={styles.infoTitle}>{t('prontidao.status.identity_section')}</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.full_name_label')}</Text>
            <Text style={styles.detailValue}>{usuario?.nome || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.whatsapp_label')}</Text>
            <Text style={styles.detailValue}>{usuario?.telefone || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.city_label')}</Text>
            <Text style={styles.detailValue}>
              {[usuario?.end_cidade, usuario?.end_estado, usuario?.end_pais].filter(Boolean).join(' / ') || notProvided}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.summary.profession')}</Text>
            <Text style={styles.detailValue}>{candidatura.profissao || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.allergies_label')}</Text>
            <Text style={styles.detailValue}>{usuario?.alergias || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.blood_type_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.tipo_sanguineo || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.declare_fit_risk_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.declara_apto_risco ? t('common.yes') : t('common.no')}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.humanitarian_mission_before_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.participou_missao_humanitaria ? t('common.yes') : t('common.no')}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.real_disaster_before_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.atuou_desastre_real ? t('common.yes') : t('common.no')}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.autonomy_days_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.autonomia_dias || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.legal_practice_abroad_label')}</Text>
            <Text style={styles.detailValue}>
              {candidatura.pode_atuar_legalmente_exterior === 'sim'
                ? t('common.yes')
                : candidatura.pode_atuar_legalmente_exterior === 'nao'
                  ? t('common.no')
                  : candidatura.pode_atuar_legalmente_exterior === 'nao_sei'
                    ? t('prontidao.form.option.i_do_not_know')
                    : notProvided}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.availability_status_label')}</Text>
            <Text style={styles.detailValue}>{candidatura.status_disponibilidade || notProvided}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.max_stay_days_label')}</Text>
            <Text style={styles.detailValue}>
              {candidatura.permanencia_max_dias
                ? `${candidatura.permanencia_max_dias} ${t('prontidao.form.summary.days')}`
                : notProvided}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.outbound_flight_label')}</Text>
            <Text style={styles.detailValue}>
              {[candidatura.voo_ida_numero, candidatura.companhia_ida, candidatura.aeroporto_saida].filter(Boolean).join(' - ') || notProvided}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('prontidao.form.field.emergency_name_label')}</Text>
            <Text style={styles.detailValue}>
              {[candidatura.emergencia_nome, candidatura.emergencia_telefone].filter(Boolean).join(' - ') || notProvided}
            </Text>
          </View>
          {isInternacional && (
            <>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t('prontidao.form.summary.passport')}</Text>
                <Text style={styles.detailValue}>
                  {candidatura.passaporte_numero || notProvided}
                  {candidatura.passaporte_validade
                    ? ` (${formatDate(candidatura.passaporte_validade, tz)})`
                    : ''}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t('prontidao.form.summary.civp')}</Text>
                <Text style={styles.detailValue}>{candidatura.civp_numero || notProvided}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t('prontidao.form.summary.travel_insurance')}</Text>
                <Text style={styles.detailValue}>
                  {candidatura.tem_seguro_viagem
                    ? [
                        candidatura.seguro_viagem_operadora,
                        candidatura.seguro_viagem_numero,
                        candidatura.seguro_viagem_validade
                          ? formatDate(candidatura.seguro_viagem_validade, tz)
                          : null,
                      ].filter(Boolean).join(' - ')
                      || notProvided
                    : t('prontidao.form.summary.no_insurance')}
                </Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.docsCard}>
          <Text style={styles.infoTitle}>{t('prontidao.status.documents_sent')}</Text>
          {data?.documentos && data.documentos.length > 0 ? (
            data.documentos.map(doc => {
              const tipoKey = `prontidao.doc.tipo.${doc.tipo}` as const;
              const statusKey = `prontidao.doc.status.${doc.status}` as const;
              const statusColor = doc.status === 'valido'
                ? colors.status.active
                : doc.status === 'invalido'
                ? colors.status.critical
                : colors.brand.accent;

              return (
                <View key={doc.tipo} style={styles.docRow}>
                  <Text style={styles.docTipo}>{t(tipoKey, { defaultValue: doc.tipo })}</Text>
                  <Text style={[styles.docStatus, { color: statusColor }]}>
                    {t(statusKey, { defaultValue: doc.status })}
                  </Text>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyDocs}>{t('prontidao.status.no_documents')}</Text>
          )}
        </View>

        <View style={styles.docsCard}>
          <Text style={styles.infoTitle}>{t('prontidao.status.upload_section')}</Text>
          {UPLOAD_TYPES.map(tipo => {
            const tipoKey = `prontidao.doc.tipo.${tipo}` as const;
            const existing = data?.documentos.find(d => d.tipo === tipo);
            const statusKey = existing
              ? `prontidao.doc.status.${existing.status}` as const
              : undefined;
            const statusColor = existing?.status === 'valido'
              ? colors.status.active
              : existing?.status === 'invalido'
              ? colors.status.critical
              : colors.brand.accent;

            const reasonKey = `prontidao.doc.reason.${tipo}` as const;

            return (
              <View key={tipo} style={styles.uploadRow}>
                <View style={styles.uploadMeta}>
                  <Text style={styles.docTipo}>{t(tipoKey, { defaultValue: tipo })}</Text>
                  <Text style={styles.docReason}>{t(reasonKey as any)}</Text>
                  <Text style={styles.docFileHint}>{t('prontidao.doc.file_hint')}</Text>
                  {statusKey && (
                    <Text style={[styles.docStatus, { color: statusColor }]}>
                      {t(statusKey, { defaultValue: existing?.status })}
                    </Text>
                  )}
                </View>
                <Button
                  label={existing
                    ? t('prontidao.status.upload_resend_cta')
                    : t('prontidao.status.upload_cta')}
                  onPress={() => { void handleUpload(tipo); }}
                  variant="secondary"
                  loading={uploadMutation.isPending}
                />
              </View>
            );
          })}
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
              onPress={() => navigation.navigate('MissaoForm', { step: 1, eventoId, internacional })}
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

        {candidatura.updated_at ? (
          <Text style={styles.updatedAt}>
            {t('prontidao.status.last_updated')} {formatDateTime(candidatura.updated_at, tz)}
          </Text>
        ) : null}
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
  uploadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  uploadMeta: {
    flex: 1,
    gap: 2,
  },
  docTipo: {
    color: colors.text.secondary,
    fontSize: 14,
    fontWeight: '600',
  },
  docReason: {
    fontSize: 12,
    color: colors.text.muted,
  },
  docFileHint: {
    fontSize: 11,
    color: colors.text.muted,
    fontStyle: 'italic',
  },
  docStatus: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  emptyDocs: {
    color: colors.text.muted,
    fontSize: 13,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  detailLabel: {
    color: colors.text.muted,
    fontSize: 13,
    flex: 1,
  },
  detailValue: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '600',
    flex: 2,
    textAlign: 'right',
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
