import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

type Props = {
  visible: boolean;
  topOffset?: number;
};

export function ScrollRefreshIndicator({ visible, topOffset = spacing.md }: Props) {
  const { t } = useTranslation();

  if (!visible) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.wrap, { top: topOffset }]}>
      <View style={styles.pill}>
        <ActivityIndicator size="small" color={colors.brand.primary} />
        <Text style={styles.label}>{t('common.updating')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    color: colors.text.primary,
    fontSize: 12,
    fontWeight: '600',
  },
});
