import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

type Status = 'IN' | 'OUT' | 'STANDBY';

interface StatusBadgeProps {
  status: Status;
  style?: ViewStyle;
}

const STATUS_CONFIG: Record<Status, { label: string; color: string; bg: string }> = {
  IN:      { label: 'PRESENTE',  color: colors.status.active,  bg: 'rgba(0,200,81,0.12)'  },
  OUT:     { label: 'FORA',      color: colors.status.out,     bg: 'rgba(108,117,125,0.12)' },
  STANDBY: { label: 'STANDBY',   color: colors.status.standby, bg: 'rgba(245,166,35,0.12)' },
};

export function StatusBadge({ status, style }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.color }, style]}>
      <View style={[styles.dot, { backgroundColor: cfg.color }]} />
      <Text style={[styles.label, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
