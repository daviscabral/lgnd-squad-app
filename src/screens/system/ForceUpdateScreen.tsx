import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface ForceUpdateScreenProps {
  storeUrl: string;
}

export function ForceUpdateScreen({ storeUrl }: ForceUpdateScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const handleUpdate = () => {
    if (storeUrl) {
      void Linking.openURL(storeUrl).catch(() => {});
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
      <Text style={styles.title}>{t('force_update.title')}</Text>
      <Text style={styles.message}>{t('force_update.message')}</Text>
      <TouchableOpacity style={styles.button} onPress={handleUpdate} disabled={!storeUrl}>
        <Text style={styles.buttonText}>{t('force_update.cta')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  title: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  message: {
    color: colors.text.secondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  button: {
    backgroundColor: colors.brand.primary,
    borderRadius: 10,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  buttonText: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
});
