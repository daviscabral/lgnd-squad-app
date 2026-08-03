import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface SoftUpdateBannerProps {
  storeUrl: string;
}

export function SoftUpdateBanner({ storeUrl }: SoftUpdateBannerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  const handleUpdate = () => {
    if (storeUrl) {
      void Linking.openURL(storeUrl).catch(() => {});
    }
  };

  return (
    <View style={[styles.banner, { paddingTop: insets.top + spacing.sm }]}>
      <Text style={styles.message}>{t('soft_update.message')}</Text>
      <View style={styles.actions}>
        <TouchableOpacity onPress={handleUpdate} disabled={!storeUrl}>
          <Text style={styles.updateText}>{t('soft_update.cta')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDismissed(true)}>
          <Text style={styles.dismissText}>{t('soft_update.dismiss')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.background.elevated,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  message: {
    color: colors.text.primary,
    fontSize: 13,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  updateText: {
    color: colors.brand.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  dismissText: {
    color: colors.text.secondary,
    fontSize: 13,
  },
});
