import React, { useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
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
  const [fullscreenVisible, setFullscreenVisible] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const lat = station.lat !== null ? Number(station.lat) : null;
  const lng = station.lng !== null ? Number(station.lng) : null;
  const hasCoords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng);

  const formatCoordinate = (value: number) => value.toFixed(6);

  const openInAppleMaps = async () => {
    if (!hasCoords) return;
    const label = encodeURIComponent(station.nome);
    const url = Platform.OS === 'ios'
      ? `http://maps.apple.com/?ll=${lat},${lng}&q=${label}`
      : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
    await Linking.openURL(url);
  };

  const openInGoogleMaps = async () => {
    if (!hasCoords) return;
    const label = encodeURIComponent(station.nome);
    const nativeUrl = Platform.OS === 'ios'
      ? `comgooglemaps://?q=${lat},${lng}&center=${lat},${lng}`
      : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
    const webUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

    const canUseNative = await Linking.canOpenURL(nativeUrl);
    await Linking.openURL(canUseNative ? nativeUrl : webUrl);
  };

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
        <>
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => setFullscreenVisible(true)}
            style={styles.mapTouchTarget}
          >
            <LeafletMapView markers={markers} circles={circles} height={260} interactive={false} />
            <View style={styles.mapHintBadge}>
              <MaterialCommunityIcons name="arrow-expand-all" size={14} color="#fff" />
              <Text style={styles.mapHintText}>Abrir mapa</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionButton} activeOpacity={0.85} onPress={openInAppleMaps}>
              <MaterialCommunityIcons name="map-outline" size={16} color={colors.text.primary} />
              <Text style={styles.actionButtonText}>Abrir no Maps</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} activeOpacity={0.85} onPress={openInGoogleMaps}>
              <MaterialCommunityIcons name="google-maps" size={16} color={colors.text.primary} />
              <Text style={styles.actionButtonText}>Google Maps</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.coordinatesBox}>
            <Text style={styles.coordinatesLabel}>Coordenadas</Text>
            <Text style={styles.coordinatesValue}>Lat {formatCoordinate(lat!)} · Lng {formatCoordinate(lng!)}</Text>
            {station.gps_radius_m > 0 ? (
              <Text style={styles.coordinatesHint}>Raio da estação: {station.gps_radius_m} m</Text>
            ) : null}
          </View>

          <Modal
            visible={fullscreenVisible}
            animationType="fade"
            transparent
            onRequestClose={() => setFullscreenVisible(false)}
          >
            <View style={styles.modalBackdrop}>
              <Pressable style={styles.modalOverlay} onPress={() => setFullscreenVisible(false)} />
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleBlock}>
                    <Text style={styles.modalTitle}>{station.nome}</Text>
                    <Text style={styles.modalCode}>{station.code}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setFullscreenVisible(false)} style={styles.modalCloseBtn}>
                    <MaterialCommunityIcons name="close" size={22} color={colors.text.primary} />
                  </TouchableOpacity>
                </View>
                <LeafletMapView
                  markers={markers}
                  circles={circles}
                  height={Math.max(320, Math.min(windowHeight - 180, 640))}
                  interactive
                />
              </View>
            </View>
          </Modal>
        </>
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
  mapTouchTarget: {
    position: 'relative',
    borderRadius: 14,
    overflow: 'hidden',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actionButtonText: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  coordinatesBox: {
    gap: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  coordinatesLabel: {
    color: colors.brand.accent,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  coordinatesValue: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  coordinatesHint: {
    color: colors.text.secondary,
    fontSize: 12,
  },
  mapHintBadge: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    backgroundColor: 'rgba(12,18,34,0.78)',
  },
  mapHintText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    padding: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  modalTitleBlock: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text.primary,
  },
  modalCode: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brand.primary,
    letterSpacing: 1.2,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  noMap:       {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    minHeight: 44, borderRadius: 12, paddingHorizontal: spacing.md,
    backgroundColor: colors.background.surface, borderWidth: 1, borderColor: colors.border,
  },
  noMapText:   { color: colors.text.muted, fontSize: 13, flex: 1 },
});
