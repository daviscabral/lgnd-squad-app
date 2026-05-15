import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useAuthStore } from '@/store/auth.store';
import { meService } from '@/services/me.service';
import { changeLocale, SupportedLang } from '@/i18n';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

export const TIMEZONES: { value: string; label: string }[] = [
  { value: 'America/Sao_Paulo',   label: 'Brasília (GMT-3)' },
  { value: 'America/Recife',      label: 'Recife (GMT-3)' },
  { value: 'America/Fortaleza',   label: 'Fortaleza (GMT-3)' },
  { value: 'America/Belem',       label: 'Belém (GMT-3)' },
  { value: 'America/Manaus',      label: 'Manaus (GMT-4)' },
  { value: 'America/Porto_Velho', label: 'Porto Velho (GMT-4)' },
  { value: 'America/Boa_Vista',   label: 'Boa Vista (GMT-4)' },
  { value: 'America/Rio_Branco',  label: 'Rio Branco (GMT-5)' },
  { value: 'America/Noronha',     label: 'Fernando de Noronha (GMT-2)' },
  { value: 'UTC',                 label: 'UTC (GMT+0)' },
  { value: 'America/New_York',    label: 'Nova York (GMT-5/-4)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (GMT-8/-7)' },
  { value: 'Europe/Lisbon',       label: 'Lisboa (GMT+0/+1)' },
  { value: 'Europe/London',       label: 'Londres (GMT+0/+1)' },
];

export function timezoneLabel(value: string): string {
  return TIMEZONES.find((tz) => tz.value === value)?.label ?? value;
}

export function ConfiguracoesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user, setUser } = useAuthStore();

  const [saving, setSaving] = useState(false);
  const [idioma, setIdioma] = useState<SupportedLang>(
    (user?.idioma as SupportedLang) ?? 'pt_BR',
  );
  const [timezone, setTimezone] = useState(user?.timezone ?? 'America/Sao_Paulo');

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.title') });
  }, [navigation, t]);

  useEffect(() => {
    setIdioma((user?.idioma as SupportedLang) ?? 'pt_BR');
    setTimezone(user?.timezone ?? 'America/Sao_Paulo');
  }, [user?.idioma, user?.timezone]);

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    try {
      const updated = await meService.saveProfile({
        nome: user.nome,
        idioma,
        timezone,
      });
      const nextUser = {
        ...user,
        ...updated,
        idioma,
        timezone,
      };
      await changeLocale(idioma);
      await setUser(nextUser);
      navigation.goBack();
    } catch {
      Alert.alert(t('common.error'), t('settings.save_error'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
    >
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>{t('profile.field_language')}</Text>
        <View style={styles.langRow}>
          {(['pt_BR', 'en_US', 'es_ES'] as const).map((lang) => (
            <TouchableOpacity
              key={lang}
              style={[styles.langOption, idioma === lang && styles.langOptionActive]}
              onPress={() => setIdioma(lang)}
            >
              <Text style={[styles.langOptionText, idioma === lang && styles.langOptionTextActive]}>
                {t(`common.language_${lang}` as any)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>{t('settings.timezone')}</Text>
        {TIMEZONES.map((tz) => (
          <TouchableOpacity
            key={tz.value}
            style={[styles.tzOption, timezone === tz.value && styles.tzOptionActive]}
            onPress={() => setTimezone(tz.value)}
          >
            <Text style={[styles.tzLabel, timezone === tz.value && styles.tzLabelActive]}>
              {tz.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        onPress={handleSave}
        disabled={saving}
        activeOpacity={0.8}
      >
        {saving
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>{t('common.save')}</Text>}
      </TouchableOpacity>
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
  card: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  langRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  langOption: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
  },
  langOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.12)',
  },
  langOptionText: {
    fontSize: 13,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  langOptionTextActive: {
    color: colors.brand.primary,
  },
  tzOption: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.background.elevated,
  },
  tzOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.12)',
  },
  tzLabel: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  tzLabelActive: {
    color: colors.brand.primary,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: colors.brand.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
