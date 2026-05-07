import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { getDb, getProntuarioById } from '@/db/hakunaDb';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaScan'>;

// Extracts prontuario_id from QR value.
// Accepts: bare number, URL ending with #/123 or ?id=123
function extractProntuarioId(value: string): number | null {
  const trimmed = value.trim();

  // bare number
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);

  // URL hash fragment: #/123
  const hashMatch = trimmed.match(/#\/(\d+)/);
  if (hashMatch) return parseInt(hashMatch[1], 10);

  // query param: id=123
  try {
    const url = new URL(trimmed);
    const id = url.searchParams.get('id');
    if (id) return parseInt(id, 10);
  } catch {
    // not a URL
  }

  return null;
}

export function HakunaScanScreen({ navigation }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [flash, setFlash] = useState(false);
  const cooldownRef = useRef(false);

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, []);

  async function handleBarCodeScanned({ data }: { data: string }) {
    if (cooldownRef.current) return;
    cooldownRef.current = true;
    setScanned(true);

    const prontuarioId = extractProntuarioId(data);

    if (!prontuarioId) {
      Alert.alert('QR inválido', 'Este QR code não corresponde a um prontuário FIRE.', [
        {
          text: 'Tentar novamente',
          onPress: () => {
            setScanned(false);
            cooldownRef.current = false;
          },
        },
      ]);
      return;
    }

    const db = await getDb();
    const prontuario = await getProntuarioById(db, prontuarioId);

    if (!prontuario) {
      Alert.alert(
        'Prontuário não encontrado',
        'Sincronize a base de dados e tente novamente.',
        [
          {
            text: 'OK',
            onPress: () => {
              setScanned(false);
              cooldownRef.current = false;
            },
          },
        ],
      );
      return;
    }

    navigation.replace('HakunaProntuario', { prontuarioId });
  }

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionBox}>
          <MaterialCommunityIcons name="camera-off" size={48} color={colors.text.muted} />
          <Text style={styles.permissionText}>
            Permissão de câmera necessária para escanear pulseiras QR.
          </Text>
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
            <Text style={styles.permissionButtonText}>Conceder permissão</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        enableTorch={flash}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />

      {/* Overlay with cutout */}
      <View style={styles.overlay}>
        <View style={styles.topFade} />
        <View style={styles.middleRow}>
          <View style={styles.sideFade} />
          <View style={styles.scanFrame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <View style={styles.sideFade} />
        </View>
        <View style={styles.bottomFade}>
          <Text style={styles.hint}>Aponte para a pulseira QR do paciente</Text>
          <TouchableOpacity
            style={styles.flashButton}
            onPress={() => setFlash((f) => !f)}
          >
            <MaterialCommunityIcons
              name={flash ? 'flashlight' : 'flashlight-off'}
              size={24}
              color={flash ? colors.brand.accent : colors.text.secondary}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const FRAME = 240;
const CORNER = 20;
const BORDER = 3;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },

  permissionBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  permissionText: { fontSize: 15, color: colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  permissionButton: { backgroundColor: colors.brand.primary, borderRadius: 8, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  permissionButtonText: { fontSize: 15, fontWeight: '600', color: colors.text.primary },

  overlay: { ...StyleSheet.absoluteFillObject },
  topFade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  middleRow: { flexDirection: 'row', height: FRAME },
  sideFade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  bottomFade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', paddingTop: spacing.lg, gap: spacing.md },

  scanFrame: { width: FRAME, height: FRAME },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.brand.primary, borderWidth: BORDER },
  cornerTL: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0 },
  cornerTR: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0 },
  cornerBL: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0 },
  cornerBR: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0 },

  hint: { fontSize: 14, color: colors.text.secondary, textAlign: 'center' },
  flashButton: { padding: spacing.sm },
});
