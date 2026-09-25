import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, StyleSheet, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Button } from '@/components/ui/Button';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

// The printed station QR (views/fire/fire_print_qr.php) encodes
// "<APP_BASE>?r=fire_scan&station=<code>". In production APP_BASE is empty
// ("/" after rtrim), so the payload is a bare query string like
// "?r=fire_scan&station=BSB-000" -- not an absolute URL, so `new URL()`
// always throws for it. That used to fall through to treating the whole
// "?r=fire_scan&station=BSB-000" string as the station code, which never
// matched any real code. Handles the absolute-URL case (APP_BASE set to a
// full origin) first, then the bare-query-string case, before finally
// falling back to the raw value for a station QR that ever carries a bare
// code instead of a URL.
function extractStationCode(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }

  try {
    const url = new URL(trimmed);
    const stationParam = url.searchParams.get('station');
    if (stationParam) {
      return stationParam;
    }
  } catch {
    // not an absolute URL — fall through to the query-string case below
  }

  const queryStart = trimmed.indexOf('?');
  if (queryStart >= 0) {
    const params = new URLSearchParams(trimmed.slice(queryStart + 1));
    const stationParam = params.get('station');
    if (stationParam) {
      return stationParam;
    }
  }

  return trimmed;
}

type Props = {
  visible: boolean;
  onScanned: (stationCode: string) => void;
  onClose: () => void;
};

export function FireStationScanModal({ visible, onScanned, onClose }: Props) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    scannedRef.current = false;
    if (!permission?.granted) {
      requestPermission();
    }
  }, [visible]);

  function handleBarCodeScanned({ data }: { data: string }): void {
    if (scannedRef.current) {
      return;
    }

    const stationCode = extractStationCode(data);
    if (!stationCode) {
      Alert.alert(t('fire.scan_qr.invalid_title'), t('fire.scan_qr.invalid_message'));
      return;
    }

    scannedRef.current = true;
    onScanned(stationCode);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.flex}>
        {!permission?.granted ? (
          <View style={styles.center}>
            <MaterialCommunityIcons name="camera-off" size={48} color={colors.text.muted} />
            <Text style={styles.permTitle}>{t('fire.scan_qr.permission_title')}</Text>
            <Text style={styles.permText}>{t('fire.scan_qr.permission_message')}</Text>
            <Button
              label={t('fire.scan_qr.grant_camera')}
              onPress={requestPermission}
              style={{ marginTop: spacing.lg }}
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={onClose}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        ) : (
          <View style={styles.cameraContainer}>
            <CameraView
              style={styles.camera}
              onBarcodeScanned={handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            >
              <View style={styles.overlay}>
                <View style={styles.scanFrame} />
                <Text style={styles.scanHint}>{t('fire.scan_qr.hint')}</Text>
                <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
              </View>
            </CameraView>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background.primary },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },

  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  scanFrame: {
    width: 220,
    height: 220,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.brand.primary,
    backgroundColor: 'transparent',
  },
  scanHint: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 20,
  },

  permTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  permText: { fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20 },
});
