import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export interface LeafletMarker {
  lat: number;
  lng: number;
  label?: string;
  color?: string;   // hex, e.g. '#E63B2E'
  pulse?: boolean;  // blue pulsing dot (user location)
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
}

function buildHtml(markers: LeafletMarker[], circles: LeafletCircle[]): string {
  const markersJson = JSON.stringify(markers);
  const circlesJson = JSON.stringify(circles);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body,#map{width:100%;height:100%;background:#12121a}
.pulse-dot{
  width:14px;height:14px;border-radius:50%;
  background:#4A90D9;border:2px solid #fff;
  box-shadow:0 0 0 0 rgba(74,144,217,.6);
  animation:pulse 1.8s infinite;
}
@keyframes pulse{
  0%{box-shadow:0 0 0 0 rgba(74,144,217,.6)}
  70%{box-shadow:0 0 0 10px rgba(74,144,217,0)}
  100%{box-shadow:0 0 0 0 rgba(74,144,217,0)}
}
.leaflet-control-attribution{display:none}
</style>
</head>
<body>
<div id="map"></div>
<script>
(function(){
  var map = L.map('map',{zoomControl:true,attributionControl:false});
  L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    {maxZoom:19,subdomains:'abcd'}
  ).addTo(map);

  var markers = ${markersJson};
  var circles = ${circlesJson};
  var group   = L.featureGroup();

  circles.forEach(function(c){
    var circ = L.circle([c.lat,c.lng],{
      radius: c.radiusM,
      color: c.color||'#E63B2E',
      fillColor: c.color||'#E63B2E',
      fillOpacity: 0.12,
      weight: 1.5,
    }).addTo(map);
    group.addLayer(circ);
  });

  markers.forEach(function(m){
    var lyr;
    if(m.pulse){
      var el = document.createElement('div');
      el.className = 'pulse-dot';
      lyr = L.marker([m.lat,m.lng],{
        icon: L.divIcon({className:'',html:el,iconSize:[14,14],iconAnchor:[7,7]})
      }).addTo(map);
    } else {
      var color = m.color||'#E63B2E';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">'
        +'<path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24S24 21 24 12C24 5.4 18.6 0 12 0z" fill="'+color+'"/>'
        +'<circle cx="12" cy="12" r="5" fill="#fff"/>'
        +'</svg>';
      lyr = L.marker([m.lat,m.lng],{
        icon: L.divIcon({
          className:'',
          html: svg,
          iconSize:[24,36],
          iconAnchor:[12,36],
          popupAnchor:[0,-36],
        })
      }).addTo(map);
    }
    if(m.label) lyr.bindPopup('<b style="font-size:13px">'+m.label+'</b>');
    group.addLayer(lyr);
  });

  if(group.getLayers().length>0){
    map.fitBounds(group.getBounds(),{padding:[28,28],maxZoom:17});
  } else {
    map.setView([-15.8,-47.9],5);
  }
})();
</script>
</body>
</html>`;
}

export function LeafletMapView({ markers = [], circles = [], height = 240 }: LeafletMapViewProps) {
  const html = useMemo(() => buildHtml(markers, circles), [markers, circles]);

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        source={{ html }}
        style={styles.webview}
        scrollEnabled={false}
        originWhitelist={['*']}
        allowsInlineMediaPlayback
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={false}
        androidLayerType="hardware"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 14, overflow: 'hidden' },
  webview:   { flex: 1, backgroundColor: '#12121a' },
});
