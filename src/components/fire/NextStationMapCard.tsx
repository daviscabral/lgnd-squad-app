import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { FireStation } from '@/services/fire.service';
import { Card } from '@/components/ui/Card';
import { LeafletMapView } from '@/components/fire/LeafletMapView';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface NextStationMapCardProps {
  station: FireStation;
  userLat?: number | null;
  userLng?: number | null;
}

export function NextStationMapCard({ station, userLat, userLng }: NextStationMapCardProps) {
  const lat = station.lat !== null ? Number(station.lat) : null;
  const lng = station.lng !== null ? Number(station.lng) : null;
  const hasCoords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng);

  const markers = hasCoords
    ? [
        ...(userLat != null && userLng != null
          ? [{ lat: userLat, lng: userLng, label: 'Você', pulse: true as const }]
          : []),
        { lat: lat!, lng: lng!, label: station.nome, color: '#E63B2E' },
      ]
    : [];

  const circles = hasCoords && station.gps_radius_m > 0
    ? [{ lat: lat!, lng: lng!, radiusM: station.gps_radius_m, color: '#E63B2E' }]
    : [];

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

      {hasCoords ? (
        <LeafletMapView markers={markers} circles={circles} height={220} />
      ) : (
        <View style={styles.noMap}>
          <MaterialCommunityIcons name="map-marker-off-outline" size={18} color={colors.text.muted} />
          <Text style={styles.noMapText}>Esta estação ainda não tem coordenadas cadastradas.</Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card:        { gap: spacing.sm },
  title:       { fontSize: 13, fontWeight: '700', color: colors.text.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  headerRow:   { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  info:        { flex: 1, gap: 2 },
  name:        { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  code:        { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1.2 },
  description: { fontSize: 13, color: colors.text.secondary },
  noMap:       {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    minHeight: 44, borderRadius: 12, paddingHorizontal: spacing.md,
    backgroundColor: colors.background.surface, borderWidth: 1, borderColor: colors.border,
  },
  noMapText:   { color: colors.text.muted, fontSize: 13, flex: 1 },
});
