import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMutation } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useEventoStore } from '@/store/evento.store';
import { checkinService, PortariaLookupResponse } from '@/services/checkin.service';
import { eventoService } from '@/services/evento.service';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

type ScanState =
  | { type: 'idle' }
  | { type: 'found'; voluntario: PortariaLookupResponse['voluntario'] }
  | { type: 'success'; tipo: 'IN' | 'OUT'; nome: string };

export function ScanScreen() {
  const insets   = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanState, setScanState] = useState<ScanState>({ type: 'idle' });
  const [paused, setPaused] = useState(false);

  const { eventoAtivo, setEventoAtivo } = useEventoStore();

  const { data: eventoAtivoData } = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    enabled: !eventoAtivo,
  });
  useEffect(() => {
    if (eventoAtivoData) setEventoAtivo(eventoAtivoData);
  }, [eventoAtivoData]);

  // Reset to idle after success feedback
  useEffect(() => {
    if (scanState.type === 'success') {
      const t = setTimeout(() => {
        setScanState({ type: 'idle' });
        setPaused(false);
      }, 3000);
      return () => clearTimeout(t);
    }
  }, [scanState]);

  const lookupMutation = useMutation({
    mutationFn: checkinService.lookupQr,
    onSuccess: (data) => {
      setScanState({ type: 'found', voluntario: data.voluntario });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'QR code não reconhecido.';
      Alert.alert('QR inválido', msg, [
        { text: 'OK', onPress: () => { setScanState({ type: 'idle' }); setPaused(false); } },
      ]);
    },
  });

  const checkinMutation = useMutation({
    mutationFn: (tipo: 'IN' | 'OUT') => {
      if (scanState.type !== 'found') throw new Error('no volunteer');
      return checkinService.portariaCheckin({
        usuario_id: scanState.voluntario.id,
        evento_id: eventoAtivo!.id,
        tipo,
      });
    },
    onSuccess: (_, tipo) => {
      const nome = scanState.type === 'found' ? scanState.voluntario.nome : '';
      setScanState({ type: 'success', tipo, nome });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível registrar.';
      Alert.alert('Erro', msg);
    },
  });

  const handleBarCode = ({ data }: { data: string }) => {
    if (paused || scanState.type !== 'idle') return;
    setPaused(true);
    lookupMutation.mutate(data);
  };

  const reset = () => {
    setScanState({ type: 'idle' });
    setPaused(false);
    lookupMutation.reset();
    checkinMutation.reset();
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>Verificando permissão de câmera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <MaterialCommunityIcons name="camera-off" size={48} color={colors.text.muted} />
        <Text style={styles.permTitle}>Câmera necessária</Text>
        <Text style={styles.permText}>
          Permita o acesso à câmera para escanear QR codes na portaria.
        </Text>
        <Button label="PERMITIR CÂMERA" onPress={requestPermission} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      {/* Evento banner */}
      {eventoAtivo && (
        <View style={styles.eventoBanner}>
          <Text style={styles.eventoLabel}>MISSÃO</Text>
          <Text style={styles.eventoNome}>{eventoAtivo.nome}</Text>
        </View>
      )}

      {/* Camera */}
      {scanState.type === 'idle' && (
        <View style={styles.cameraContainer}>
          <CameraView
            style={styles.camera}
            onBarcodeScanned={handleBarCode}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          >
            <View style={styles.overlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.scanHint}>Aponte para o QR code do voluntário</Text>
            </View>
          </CameraView>
        </View>
      )}

      {/* Loading */}
      {paused && scanState.type === 'idle' && lookupMutation.isPending && (
        <View style={styles.center}>
          <Text style={styles.loadingText}>Verificando...</Text>
        </View>
      )}

      {/* Found — confirm checkin */}
      {scanState.type === 'found' && (
        <ScrollView contentContainerStyle={styles.resultContent}>
          <Card style={styles.volCard}>
            <View style={styles.volHeader}>
              <MaterialCommunityIcons name="account-check" size={28} color={colors.status.active} />
              <Text style={styles.volEncontrado}>Voluntário identificado</Text>
            </View>
            <View style={styles.divider} />
            <Text style={styles.volNome}>{scanState.voluntario.nome}</Text>
            {!!scanState.voluntario.numero_legendario && (
              <Text style={styles.volLegend}>Nº {scanState.voluntario.numero_legendario}</Text>
            )}
            {!!scanState.voluntario.profissao && (
              <Text style={styles.volProfissao}>{scanState.voluntario.profissao}</Text>
            )}
          </Card>

          <View style={styles.actionRow}>
            <Button
              label="ENTRADA"
              variant="primary"
              size="lg"
              style={styles.actionBtn}
              loading={checkinMutation.isPending && checkinMutation.variables === 'IN'}
              disabled={checkinMutation.isPending}
              onPress={() => checkinMutation.mutate('IN')}
            />
            <Button
              label="SAÍDA"
              variant="danger"
              size="lg"
              style={styles.actionBtn}
              loading={checkinMutation.isPending && checkinMutation.variables === 'OUT'}
              disabled={checkinMutation.isPending}
              onPress={() => checkinMutation.mutate('OUT')}
            />
          </View>

          <Button label="CANCELAR" variant="ghost" onPress={reset} fullWidth />
        </ScrollView>
      )}

      {/* Success feedback */}
      {scanState.type === 'success' && (
        <View style={styles.successBox}>
          <MaterialCommunityIcons
            name={scanState.tipo === 'IN' ? 'login' : 'logout'}
            size={56}
            color={scanState.tipo === 'IN' ? colors.status.active : colors.brand.accent}
          />
          <Text style={styles.successLabel}>
            {scanState.tipo === 'IN' ? 'ENTRADA REGISTRADA' : 'SAÍDA REGISTRADA'}
          </Text>
          <Text style={styles.successNome}>{scanState.nome}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex:  { flex: 1, backgroundColor: colors.background.primary },
  center: {
    flex: 1, backgroundColor: colors.background.primary,
    alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, gap: spacing.md,
  },

  eventoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.lg,
    backgroundColor: colors.background.surface,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  eventoLabel: { fontSize: 10, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1 },
  eventoNome:  { fontSize: 13, fontWeight: '600', color: colors.text.primary },

  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  overlay: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  scanFrame: {
    width: 220, height: 220, borderRadius: 12,
    borderWidth: 3, borderColor: colors.brand.primary,
    backgroundColor: 'transparent',
  },
  scanHint: {
    color: '#fff', fontSize: 14, fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs, borderRadius: 20,
  },

  resultContent: { padding: spacing.lg, gap: spacing.md },

  volCard:    { gap: spacing.sm },
  volHeader:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  volEncontrado: { fontSize: 15, fontWeight: '700', color: colors.status.active },
  divider:    { height: 1, backgroundColor: colors.border },
  volNome:    { fontSize: 20, fontWeight: '700', color: colors.text.primary },
  volLegend:  { fontSize: 14, fontWeight: '600', color: colors.brand.primary },
  volProfissao: { fontSize: 13, color: colors.text.secondary },

  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionBtn: { flex: 1 },

  successBox: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: spacing.md, backgroundColor: colors.background.primary,
  },
  successLabel: {
    fontSize: 20, fontWeight: '800', color: colors.text.primary, letterSpacing: 1,
  },
  successNome: { fontSize: 16, color: colors.text.secondary },

  permTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  permText:  { fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20 },
  loadingText: { fontSize: 16, color: colors.text.secondary },
});
