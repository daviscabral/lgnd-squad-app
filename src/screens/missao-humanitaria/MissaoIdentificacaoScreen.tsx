import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { prontidaoService } from '@/services/prontidao.service';
import { useAuthStore } from '@/store/auth.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { DOCUMENT_TYPE_OPTIONS } from '@/utils/documentTypes';
import type { ProntidaoStackParamList } from '@/navigation/ProntidaoNavigator';

type DocumentMode = 'cpf' | 'other_document';

export function MissaoIdentificacaoScreen(): React.JSX.Element {
  const navigation   = useNavigation<any>();
  const route        = useRoute<RouteProp<ProntidaoStackParamList, 'MissaoIdentificacao'>>();
  const { t }        = useTranslation();
  const { user, login }     = useAuthStore();

  const eventoId      = route.params?.eventoId;
  const internacional = route.params?.internacional ?? true;
  const [numero, setNumero]     = useState('');
  const [email, setEmail]       = useState('');
  const [cpf, setCpf]           = useState('');
  const [documentMode, setDocumentMode]       = useState<DocumentMode>('cpf');
  const [documentoTipo, setDocumentoTipo]     = useState('');
  const [documentoNumero, setDocumentoNumero] = useState('');
  const [loading, setLoading]   = useState(false);

  const isLoggedIn    = !!user;
  const userNumeroLeg = user?.numero_legendario ?? '';
  const userCpf       = user?.cpf ?? '';
  const userDocumentoNumero = user?.documento_numero ?? '';

  const hasThirdFactor = documentMode === 'cpf'
    ? !!cpf.trim()
    : !!(documentoTipo.trim() && documentoNumero.trim());

  const handleSelectDocumentType = (): void => {
    Alert.alert(
      t('register_civil.document_type'),
      undefined,
      [
        ...DOCUMENT_TYPE_OPTIONS.map((option) => ({
          text: t(option.labelKey),
          onPress: () => setDocumentoTipo(option.value),
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );
  };

  const handleLookup = async (): Promise<void> => {
    const query = numero.trim() || userNumeroLeg;

    if (!isLoggedIn && (!query || !email.trim() || !hasThirdFactor)) {
      Alert.alert(t('prontidao.identification.error.required'), t('prontidao.identification.error.required_body'));
      return;
    }

    setLoading(true);
    try {
      const res = await prontidaoService.lookupLegendario(
        eventoId ?? 0,
        query,
        isLoggedIn ? undefined : email.trim(),
        isLoggedIn ? userCpf : (documentMode === 'cpf' ? cpf.trim() : undefined),
        isLoggedIn ? undefined : (documentMode === 'other_document' ? documentoTipo.trim() : undefined),
        isLoggedIn ? undefined : (documentMode === 'other_document' ? documentoNumero.trim() : undefined),
      );

      if (!res.found) {
        Alert.alert(
          t('prontidao.identification.error.not_found'),
          t('prontidao.identification.error.not_found_body'),
        );
        return;
      }

      if (res.access_token && res.refresh_token && res.auth_user) {
        await login(res.auth_user, res.access_token, res.refresh_token);
      }

      if (res.candidatura_status && res.candidatura_status !== 'rascunho') {
        navigation.navigate('MissaoStatus', { eventoId, internacional });
        return;
      }

      navigation.navigate('MissaoForm', {
        step: 1,
        eventoId,
        internacional,
        prefillUsuario: res.usuario,
      });
    } catch (err) {
      const code = (err as any)?.response?.data?.error?.code;
      if (code === 'ACCOUNT_CONFLICT') {
        Alert.alert(
          t('prontidao.identification.error.account_conflict'),
          t('prontidao.identification.error.account_conflict_body'),
        );
        return;
      }
      if (code === 'ACCOUNT_EXISTS_CONFLICT') {
        Alert.alert(
          t('prontidao.identification.error.account_exists_conflict'),
          t('prontidao.identification.error.account_exists_conflict_body'),
        );
        return;
      }
      Alert.alert(t('common.error'), t('prontidao.identification.error.search_failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('prontidao.identification.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t('prontidao.identification.confirm_identity')}</Text>
        <Text style={styles.subtitle}>
          {t('prontidao.identification.hint')}
        </Text>

        {isLoggedIn && userNumeroLeg ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>{t('prontidao.identification.logged_in_as')}</Text>
            <Text style={styles.cardName}>{user?.nome}</Text>
            <Text style={styles.cardMeta}>{t('prontidao.identification.legendary_number_prefix')} {userNumeroLeg}</Text>
            {!!userCpf ? (
              <Text style={styles.cardMeta}>{t('prontidao.identification.cpf_prefix')} {userCpf}</Text>
            ) : !!userDocumentoNumero && (
              <Text style={styles.cardMeta}>{t('prontidao.identification.documento_prefix')} {userDocumentoNumero}</Text>
            )}
            <Button
              label={t('prontidao.identification.continue_cta')}
              onPress={handleLookup}
              loading={loading}
              fullWidth
              style={{ marginTop: spacing.md }}
            />
          </View>
        ) : (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('prontidao.identification.legendary_number_label')}</Text>
              <TextInput
                style={styles.input}
                value={numero}
                onChangeText={setNumero}
                placeholder={t('prontidao.identification.legendary_number_placeholder')}
                placeholderTextColor={colors.text.muted}
                keyboardType="numeric"
                editable={!loading}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('prontidao.identification.email_label')}</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder={t('prontidao.identification.email_placeholder')}
                placeholderTextColor={colors.text.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                onSubmitEditing={handleLookup}
                editable={!loading}
              />
            </View>

            <View style={styles.toggleField}>
              <Text style={styles.toggleLabel}>{t('register_civil.main_document')}</Text>
              <View style={styles.toggleRow}>
                <Button
                  label={t('register_civil.document_mode_cpf')}
                  size="sm"
                  variant={documentMode === 'cpf' ? 'primary' : 'secondary'}
                  onPress={() => {
                    setDocumentMode('cpf');
                    setDocumentoTipo('');
                    setDocumentoNumero('');
                  }}
                  style={styles.toggleBtn}
                />
                <Button
                  label={t('register_civil.document_mode_foreign')}
                  size="sm"
                  variant={documentMode === 'other_document' ? 'primary' : 'secondary'}
                  onPress={() => {
                    setDocumentMode('other_document');
                    setCpf('');
                  }}
                  style={styles.toggleBtn}
                />
              </View>
              <Text style={styles.toggleHint}>{t('register_civil.document_hint')}</Text>
            </View>

            {documentMode === 'cpf' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('prontidao.identification.cpf_label')}</Text>
                <TextInput
                  style={styles.input}
                  value={cpf}
                  onChangeText={setCpf}
                  placeholder={t('prontidao.identification.cpf_placeholder')}
                  placeholderTextColor={colors.text.muted}
                  keyboardType="numeric"
                  editable={!loading}
                />
              </View>
            ) : (
              <>
                <TouchableOpacity activeOpacity={0.85} onPress={handleSelectDocumentType} style={styles.selectField}>
                  <Text style={styles.selectLabel}>{t('register_civil.document_type')}</Text>
                  <Text style={[styles.selectValue, !documentoTipo && styles.selectPlaceholder]}>
                    {documentoTipo || t('register_civil.document_type_placeholder')}
                  </Text>
                </TouchableOpacity>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{t('register_civil.document_number')}</Text>
                  <TextInput
                    style={styles.input}
                    value={documentoNumero}
                    onChangeText={setDocumentoNumero}
                    autoCapitalize="characters"
                    editable={!loading}
                  />
                </View>
              </>
            )}

            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.brand.primary} />
                <Text style={styles.loadingText}>{t('prontidao.identification.searching')}</Text>
              </View>
            )}

            <Button
              label={t('prontidao.identification.search_cta')}
              onPress={handleLookup}
              loading={loading}
              disabled={loading || numero.trim() === '' || email.trim() === '' || !hasThirdFactor}
              fullWidth
            />

            <Button
              label={t('prontidao.identification.login_cta')}
              onPress={() => navigation.navigate('Login')}
              variant="ghost"
              fullWidth
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.background.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  cardLabel: {
    color: colors.text.muted,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  cardName: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  cardMeta: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  inputGroup: {
    gap: spacing.xs,
  },
  label: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    color: colors.text.primary,
    fontSize: 16,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  loadingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  toggleField: { gap: spacing.sm },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  toggleRow: { flexDirection: 'row', gap: spacing.sm },
  toggleBtn: { flex: 1 },
  toggleHint: { fontSize: 12, color: colors.text.muted, lineHeight: 18 },
  selectField: {
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.surface,
  },
  selectLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  selectValue: {
    fontSize: 16,
    color: colors.text.primary,
  },
  selectPlaceholder: {
    color: colors.text.secondary,
  },
});
