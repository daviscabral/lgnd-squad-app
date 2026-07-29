import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { MissoesStackParamList } from '@/navigation/MissoesNavigator';

type Props = NativeStackScreenProps<MissoesStackParamList, 'MissaoDetail'>;

export function MissaoDetailScreen({ route }: Props) {
  const { t } = useTranslation();
  const { missaoId } = route.params;

  return (
    <View style={styles.container}>
      <MaterialCommunityIcons name="progress-wrench" size={40} color={colors.text.muted} />
      <Text style={styles.title}>{t('missoes.detail.placeholder_title')}</Text>
      <Text style={styles.body}>
        {t('missoes.detail.placeholder_body', { missaoId })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.background.primary,
  },
  title: {
    ...typography.h3,
  },
  body: {
    ...typography.bodySmall,
    color: colors.text.muted,
    textAlign: 'center',
  },
});
