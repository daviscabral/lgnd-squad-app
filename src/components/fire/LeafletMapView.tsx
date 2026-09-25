import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { WebView } from 'react-native-webview';
import { WebViewErrorEvent, WebViewHttpErrorEvent, WebViewRenderProcessGoneEvent } from 'react-native-webview/lib/WebViewTypes';
import * as Sentry from '@sentry/react-native';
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

// iOS renders Apple Maps natively (no API key/billing required); Android would
// need a paid Google Maps SDK key, so it renders Leaflet + OpenStreetMap tiles
// in a WebView instead. See buildLeafletHtml below.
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

function escapeForScriptTag(json: string): string {
  const retval = json.replace(/</g, '\\u003c');

  return retval;
}

function buildLeafletHtml(markers: LeafletMarker[], circles: LeafletCircle[], interactive: boolean): string {
  const cartoApiKey = process.env.EXPO_PUBLIC_CARTO_API_KEY ?? '';
  const payload = escapeForScriptTag(JSON.stringify({ markers, circles, interactive, cartoApiKey }));

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; background: #dfe8f1; }
    .lgnd-pin {
      width: 22px; height: 22px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
      border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.4);
    }
    .lgnd-pin.pulse { animation: lgnd-pulse 1.6s infinite; }
    @keyframes lgnd-pulse {
      0% { box-shadow: 0 0 0 0 rgba(74,144,217,0.6); }
      70% { box-shadow: 0 0 0 12px rgba(74,144,217,0); }
      100% { box-shadow: 0 0 0 0 rgba(74,144,217,0); }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script id="lgnd-data" type="application/json">${payload}</script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    // Marker labels come from user-editable data (nome/equipe_nome, station names) and
    // Leaflet's bindTooltip sets innerHTML for string content, so labels must be escaped
    // before reaching the DOM or a crafted name executes as script inside this WebView.
    function escapeHtml(value) {
      var div = document.createElement('div');
      div.textContent = value;
      return div.innerHTML;
    }

    var data = JSON.parse(document.getElementById('lgnd-data').textContent);
    var map = L.map('map', {
      zoomControl: data.interactive,
      dragging: data.interactive,
      scrollWheelZoom: data.interactive,
      doubleClickZoom: data.interactive,
      touchZoom: data.interactive,
      boxZoom: false,
      keyboard: false,
      // sem view inicial o tile layer nao consegue calcular a posicao dos
      // tiles (layerPointToLatLng falha); setView/fitBounds abaixo reajusta.
      center: [-15.8, -47.9],
      zoom: 4,
    });

    // tile.openstreetmap.org proibe uso embarcado em apps distribuidos (bloqueia
    // trafego de app); CARTO serve os mesmos dados OSM em basemaps, mas agora exige
    // uma API key no parametro ?key= (senao os tiles saem com marca d'agua).
    var tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    if (data.cartoApiKey) {
      tileUrl += '?key=' + encodeURIComponent(data.cartoApiKey);
    }
    L.tileLayer(tileUrl, {
      subdomains: 'abcd',
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    }).addTo(map);

    var layers = [];

    data.circles.forEach(function (circle) {
      var color = circle.color || '#E63B2E';
      var layer = L.circle([circle.lat, circle.lng], {
        radius: circle.radiusM,
        color: color,
        fillColor: color,
        fillOpacity: 0.12,
        weight: 2,
      }).addTo(map);

      layers.push(layer);
    });

    data.markers.forEach(function (marker) {
      var color = marker.pulse ? '#4A90D9' : (marker.color || '#E63B2E');
      var icon = L.divIcon({
        className: '',
        html: '<div class="lgnd-pin' + (marker.pulse ? ' pulse' : '') + '" style="background:' + color + '"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      });
      var layer = L.marker([marker.lat, marker.lng], { icon: icon }).addTo(map);

      if (marker.label) {
        layer.bindTooltip(escapeHtml(marker.label), { direction: 'top', offset: [0, -20] });
      }

      layers.push(layer);
    });

    var hasLayers = layers.length > 0;

    if (hasLayers) {
      var group = L.featureGroup(layers);
      map.fitBounds(group.getBounds().pad(0.35), { maxZoom: 16 });
    } else {
      map.setView([-15.8, -47.9], 4);
    }
  </script>
</body>
</html>`;
}

interface PlatformMapViewProps {
  markers: LeafletMarker[];
  circles: LeafletCircle[];
  interactive: boolean;
}

function IosMapView({ markers, circles, interactive }: PlatformMapViewProps) {
  const initialRegion = useMemo(() => buildRegion(markers, circles), [markers, circles]);
  // Key excludes lat/lng on purpose: live GPS heartbeats update coordinates every
  // few seconds, and remounting Apple's native MapView that often is wasteful and
  // causes a visible flicker/re-center. Only remount when the marker/circle SET
  // changes (someone joins/leaves the view), not on every position update.
  const mapKey = useMemo(
    () => JSON.stringify({
      markers: markers.map((marker) => [marker.label, marker.color, marker.pulse]),
      circles: circles.map((circle) => [circle.radiusM, circle.color]),
    }),
    [markers, circles],
  );

  return (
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
  );
}

function AndroidMapView({ markers, circles, interactive }: PlatformMapViewProps) {
  const { t } = useTranslation();
  const [hasError, setHasError] = useState(false);
  const html = useMemo(
    () => buildLeafletHtml(markers, circles, interactive),
    [markers, circles, interactive],
  );

  const handleError = (event: WebViewErrorEvent | WebViewHttpErrorEvent): void => {
    setHasError(true);
    Sentry.captureException(new Error('LeafletMapView Android WebView failed to load'), {
      extra: { nativeEvent: event.nativeEvent },
    });
  };

  const handleRenderProcessGone = (event: WebViewRenderProcessGoneEvent): void => {
    setHasError(true);
    Sentry.captureException(new Error('LeafletMapView Android WebView render process gone'), {
      extra: { nativeEvent: event.nativeEvent },
    });
  };

  if (hasError) {
    return (
      <View style={styles.errorState}>
        <Text style={styles.emptyText}>{t('fire.map_load_error')}</Text>
      </View>
    );
  }

  return (
    <WebView
      style={StyleSheet.absoluteFill}
      source={{ html }}
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      overScrollMode="never"
      startInLoadingState
      userAgent="LGNDSquadApp/1.0 (+https://squad.borri.com.br)"
      onError={handleError}
      onHttpError={handleError}
      onRenderProcessGone={handleRenderProcessGone}
    />
  );
}

export function LeafletMapView({ markers = [], circles = [], height = 240, interactive = true, emptyLabel }: LeafletMapViewProps) {
  const { t } = useTranslation();
  const isEmpty = markers.length === 0 && circles.length === 0;

  return (
    <View style={[styles.container, { height }]}>
      {Platform.OS === 'ios' ? (
        <IosMapView markers={markers} circles={circles} interactive={interactive} />
      ) : (
        <AndroidMapView markers={markers} circles={circles} interactive={interactive} />
      )}

      {isEmpty && (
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
  errorState: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dfe8f1',
    paddingHorizontal: 20,
  },
  emptyText: {
    color: colors.text.secondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
