import React, { useLayoutEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Linking, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { meService, MeuDocumento, SelfServiceDocumentType } from '@/services/me.service';

function statusTone(documento: MeuDocumento): { backgroundColor: string; color: string } {
  if (documento.expirado) {
    return { backgroundColor: 'rgba(255,68,68,0.16)', color: colors.status.critical };
  }
  if (documento.status === 'valido') {
    return { backgroundColor: 'rgba(0,200,81,0.16)', color: colors.status.active };
  }
  if (documento.status === 'invalido') {
    return { backgroundColor: 'rgba(255,68,68,0.16)', color: colors.status.critical };
  }
  return { backgroundColor: 'rgba(245,166,35,0.16)', color: colors.brand.accent };
}

export function MeusDocumentosScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [uploadingType, setUploadingType] = useState<SelfServiceDocumentType | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('documentos.title') });
  }, [navigation, t]);

  const { data: documentos, isLoading, isError, refetch } = useQuery({
    queryKey: ['me', 'documentos'],
    queryFn: meService.documentos,
  });

  const handleUpload = async (tipo: SelfServiceDocumentType) => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];

    setUploadingType(tipo);
    try {
      await meService.uploadDocumento({
        tipo,
        uri: asset.uri,
        name: asset.name ?? `${tipo}.pdf`,
        mimeType: asset.mimeType ?? undefined,
      });
      await refetch();
      Alert.alert(t('common.success'), t('documentos.upload_success'));
    } catch {
      Alert.alert(t('common.error'), t('documentos.upload_error'));
    } finally {
      setUploadingType(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
    >
      <Text style={styles.subtitle}>{t('documentos.subtitle')}</Text>

      {isLoading && (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand.primary} />
        </View>
      )}

      {isError && (
        <Card style={styles.card}>
          <Text style={styles.errorText}>{t('documentos.load_error')}</Text>
          <Button label={t('documentos.retry')} onPress={() => refetch()} size="sm" variant="secondary" />
        </Card>
      )}

      {documentos?.map((documento) => {
        const tone = statusTone(documento);
        const statusKey = documento.expirado ? 'expirado' : documento.status;

        return (
          <Card key={documento.tipo} style={styles.card}>
            <View style={styles.rowHeader}>
              <Text style={styles.docTitle}>{t(`documentos.tipo.${documento.tipo}`)}</Text>
              <View style={[styles.badge, { backgroundColor: tone.backgroundColor }]}>
                <Text style={[styles.badgeText, { color: tone.color }]}>
                  {t(`documentos.status.${statusKey}`)}
                </Text>
              </View>
            </View>

            <Text style={styles.metaText}>
              {documento.validade_ate
                ? t('documentos.validade_ate', { date: documento.validade_ate })
                : documento.enviado
                  ? t('documentos.sem_validade')
                  : t('documentos.nao_enviado')}
            </Text>

            <View style={styles.actionsRow}>
              {!!documento.arquivo_path && (
                <Button
                  label={t('documentos.ver_arquivo')}
                  variant="secondary"
                  size="sm"
                  onPress={() => Linking.openURL(documento.arquivo_path)}
                />
              )}
              <Button
                label={uploadingType === documento.tipo ? t('common.sending') : documento.enviado ? t('documentos.reenviar') : t('documentos.enviar')}
                variant={documento.enviado ? 'secondary' : 'primary'}
                size="sm"
                onPress={() => handleUpload(documento.tipo)}
                loading={uploadingType === documento.tipo}
              />
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
  centered: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: colors.text.muted,
  },
  card: {
    gap: spacing.sm,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  docTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  errorText: {
    fontSize: 13,
    color: colors.status.critical,
  },
});
