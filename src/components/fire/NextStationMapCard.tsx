import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { FireStation } from '@/services/fire.service';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface NextStationMapCardProps {
  station: FireStation;
}

export function NextStationMapCard({ station }: NextStationMapCardProps) {
  const latitude = station.lat !== null ? Number(station.lat) : null;
  const longitude = station.lng !== null ? Number(station.lng) : null;
  const hasCoordinates =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const handleOpenMaps = async () => {
    if (!hasCoordinates) return;

    const label = encodeURIComponent(`${station.nome} (${latitude},${longitude})`);
    const url = `https://www.google.com/maps/search/?api=1&query=${label}`;
    await Linking.openURL(url);
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Próxima estação</Text>
      <View style={styles.headerRow}>
        <View style={styles.info}>
          <Text style={styles.name}>{station.nome}</Text>
          <Text style={styles.code}>{station.code}</Text>
          {!!station.descricao && <Text style={styles.description}>{station.descricao}</Text>}
        </View>
        <MaterialCommunityIcons name="flag-checkered" size={24} color={colors.brand.primary} />
      </View>

      {hasCoordinates ? (
        <>
          <View style={styles.mapPreview}>
            <MaterialCommunityIcons name="map-marker-radius-outline" size={22} color={colors.brand.primary} />
            <View style={styles.mapPreviewTextWrap}>
              <Text style={styles.mapPreviewTitle}>Localizacao disponivel</Text>
              <Text style={styles.mapPreviewCoords}>
                {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.mapButton} onPress={handleOpenMaps} activeOpacity={0.85}>
            <MaterialCommunityIcons name="map-search" size={16} color={colors.text.primary} />
            <Text style={styles.mapButtonText}>Abrir localização</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.noMap}>
          <MaterialCommunityIcons name="map-marker-off-outline" size={18} color={colors.text.muted} />
          <Text style={styles.noMapText}>Esta estação ainda não tem latitude/longitude cadastradas.</Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  code: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1.2 },
  description: { fontSize: 13, color: colors.text.secondary },
  mapPreview: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mapPreviewTextWrap: {
    flex: 1,
    gap: 4,
  },
  mapPreviewTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  mapPreviewCoords: {
    fontSize: 12,
    color: colors.text.secondary,
  },
  mapButton: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  mapButtonText: { color: colors.text.primary, fontSize: 14, fontWeight: '700' },
  noMap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noMapText: { color: colors.text.muted, fontSize: 13, flex: 1 },
});
