import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import MapView, { Circle, Marker, PROVIDER_DEFAULT, Region } from 'react-native-maps';

import { colors } from '@/theme/colors';

export interface LeafletMarker {
  lat: number;
  lng: number;
  label?: string;
  color?: string;
  pulse?: boolean;
}

export interface LeafletCircle {
  lat: number;
  lng: number;
  radiusM: number;
  color?: string;
}

interface LeafletMapViewProps {
  markers?: LeafletMarker[];
  circles?: LeafletCircle[];
  height?: number;
  interactive?: boolean;
  emptyLabel?: string;
}

function clampDelta(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function buildRegion(markers: LeafletMarker[], circles: LeafletCircle[]): Region {
  const points = [
    ...markers.map((marker) => ({ lat: marker.lat, lng: marker.lng })),
    ...circles.flatMap((circle) => {
      const latOffset = circle.radiusM / 111_320;
      const lngDivisor = Math.max(Math.cos(circle.lat * Math.PI / 180), 0.2);
      const lngOffset = circle.radiusM / (111_320 * lngDivisor);

      return [
        { lat: circle.lat - latOffset, lng: circle.lng - lngOffset },
        { lat: circle.lat + latOffset, lng: circle.lng + lngOffset },
      ];
    }),
  ];

  if (points.length === 0) {
    return {
      latitude: -15.8,
      longitude: -47.9,
      latitudeDelta: 18,
      longitudeDelta: 18,
    };
  }

  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latitude = (minLat + maxLat) / 2;
  const longitude = (minLng + maxLng) / 2;
  const latitudeDelta = clampDelta((maxLat - minLat) * 1.5 || 0.012, 0.008, 18);
  const longitudeDelta = clampDelta((maxLng - minLng) * 1.5 || 0.012, 0.008, 18);

  return {
    latitude,
    longitude,
    latitudeDelta,
    longitudeDelta,
  };
}

export function LeafletMapView({ markers = [], circles = [], height = 240, interactive = true, emptyLabel }: LeafletMapViewProps) {
  const { t } = useTranslation();
  const initialRegion = useMemo(() => buildRegion(markers, circles), [markers, circles]);
  const mapKey = useMemo(
    () => JSON.stringify({
      markers: markers.map((marker) => [marker.lat, marker.lng, marker.label, marker.color, marker.pulse]),
      circles: circles.map((circle) => [circle.lat, circle.lng, circle.radiusM, circle.color]),
    }),
    [markers, circles],
  );

  return (
    <View style={[styles.container, { height }]}>
      <MapView
        key={mapKey}
        provider={PROVIDER_DEFAULT}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        loadingEnabled
        toolbarEnabled={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        rotateEnabled={false}
        pitchEnabled={false}
        moveOnMarkerPress={false}
        showsCompass={false}
        showsScale={false}
      >
        {circles.map((circle, index) => (
          <Circle
            key={`circle-${index}-${circle.lat}-${circle.lng}-${circle.radiusM}`}
            center={{ latitude: circle.lat, longitude: circle.lng }}
            radius={circle.radiusM}
            strokeColor={circle.color ?? '#E63B2E'}
            fillColor="rgba(230,59,46,0.12)"
            strokeWidth={2}
          />
        ))}

        {markers.map((marker, index) => (
          <Marker
            key={`marker-${index}-${marker.lat}-${marker.lng}-${marker.label ?? ''}`}
            coordinate={{ latitude: marker.lat, longitude: marker.lng }}
            title={marker.label}
            pinColor={marker.pulse ? '#4A90D9' : (marker.color ?? '#E63B2E')}
          />
        ))}
      </MapView>

      {markers.length === 0 && circles.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>{emptyLabel ?? t('fire.map_unavailable')}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#dfe8f1',
  },
  emptyState: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(223,232,241,0.96)',
    paddingHorizontal: 20,
  },
  emptyText: {
    color: colors.text.secondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
