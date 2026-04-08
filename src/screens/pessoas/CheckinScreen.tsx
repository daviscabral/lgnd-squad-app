import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useOperationalContext } from '@/hooks/useOperationalContext';
import { checkinService, CheckinTipo } from '@/services/checkin.service';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, FLOATING_OPERATIONAL_HEADER_HEIGHT } from '@/components/ui/FloatingOperationalHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

function faseLabel(fase: string): string {
  if (fase === 'em_andamento') return 'EM ANDAMENTO';
  if (fase === 'encerrado')    return 'ENCERRADO';
  return 'PRÉ-EVENTO';
}
function faseBannerStyle(fase: string) {
  if (fase === 'em_andamento') return { backgroundColor: 'rgba(0,200,81,0.1)', borderLeftColor: colors.status.active };
  if (fase === 'encerrado')    return { backgroundColor: 'rgba(108,117,125,0.15)', borderLeftColor: colors.status.out };
  return {};
}
function faseTextStyle(fase: string) {
  if (fase === 'em_andamento') return { color: colors.status.active };
  if (fase === 'encerrado')    return { color: colors.status.out };
  return {};
}

export function CheckinScreen() {
  const insets      = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    checkinEstado,
    checkinAvailability,
    checkinEstadoQuery,
  } = useOperationalContext({ withCheckinState: true });
  const [comVeiculo, setComVeiculo] = useState(false);
  const estado: CheckinTipo = checkinEstado ?? 'OUT';
  const estadoLoading = checkinEstadoQuery.isLoading;

  // Checkin mutation
  const mutation = useMutation({
    mutationFn: async (tipo: CheckinTipo) => {
      let lat: number | undefined;
      let lng: number | undefined;
      let acc: number | undefined;
      let gpsCidade: string | undefined;
      let gpsEstado: string | undefined;

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          throw new Error('Permissão de localização é obrigatória para registrar check-in.');
        }

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
        acc = loc.coords.accuracy ?? undefined;

        const reverse = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });

        const geo = reverse[0];
        gpsCidade = geo?.city ?? geo?.district ?? geo?.subregion ?? undefined;
        gpsEstado = geo?.region ?? undefined;

        if (!gpsCidade) {
          throw new Error('Não foi possível confirmar sua cidade atual pelo GPS.');
        }
      } catch (error: any) {
        throw new Error(error?.message ?? 'Não foi possível validar sua localização atual.');
      }

      return checkinService.checkin({
        evento_id: eventoAtivo!.id,
        tipo,
        com_veiculo: comVeiculo ? 1 : 0,
        lat,
        lng,
        acc,
        gps_cidade: gpsCidade,
        gps_estado: gpsEstado,
      });
    },
    onSuccess: (result) => {
      // Update cache immediately
      queryClient.setQueryData(['checkin', 'estado', eventoAtivo?.id], {
        estado: result.estado,
        evento_id: eventoAtivo!.id,
        usuario_id: 0,
      });
    },
    onError: (err: any) => {
      const responseData = err?.response?.data;
      const msg =
        responseData?.error?.message ??
        (typeof responseData === 'string' ? responseData.slice(0, 220) : null) ??
        err?.message ??
        'Não foi possível registrar. Tente novamente.';
      Alert.alert('Erro', msg);
    },
  });

  const handleCheckin = (tipo: CheckinTipo) => {
    const label = tipo === 'IN' ? 'ENTRADA' : 'SAÍDA';
    Alert.alert(
      `Registrar ${label}?`,
      eventoAtivo?.nome,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', style: tipo === 'IN' ? 'default' : 'destructive', onPress: () => mutation.mutate(tipo) },
      ],
    );
  };

  if (!eventoAtivo) {
    return (
      <View style={styles.empty}>
        <MaterialCommunityIcons name="calendar-remove" size={48} color={colors.text.muted} />
        <Text style={styles.emptyTitle}>Sem missão ativa</Text>
        <Text style={styles.emptyText}>Você não está alocado em nenhuma missão no momento.</Text>
      </View>
    );
  }

  return (
      <View style={styles.flex}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      >
        {/* Phase banner */}
        <View style={[styles.faseBanner, faseBannerStyle(eventoAtivo.fase)]}>
          <Text style={[styles.faseLabel, faseTextStyle(eventoAtivo.fase)]}>
            {faseLabel(eventoAtivo.fase)}
          </Text>
        </View>

        {/* Current state */}
        <Card style={styles.stateCard}>
          <Text style={styles.stateLabel}>SITUAÇÃO ATUAL</Text>
          {estadoLoading ? (
            <Text style={styles.stateLoading}>Verificando...</Text>
          ) : (
            <View style={styles.stateRow}>
              <StatusBadge status={checkinEstado === 'IN' ? 'IN' : checkinEstado === 'OUT' ? 'OUT' : 'STANDBY'} />
              <Text style={styles.stateDescription}>
                {checkinEstado === 'IN'
                  ? 'Você está registrado como presente.'
                  : checkinEstado === 'OUT'
                    ? 'Você não está registrado como presente.'
                    : 'Sua situação atual não pôde ser confirmada neste momento.'}
              </Text>
            </View>
          )}
        </Card>

        {checkinAvailability.warning && (
          <Card style={styles.warningCard}>
            <Text style={styles.warningText}>{checkinAvailability.warning}</Text>
          </Card>
        )}

        {/* Vehicle toggle */}
        <Card>
          <Text style={styles.toggleLabel}>Estou com veículo</Text>
          <View style={styles.toggleRow}>
            <Button
              label="Sim"
              variant={comVeiculo ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => setComVeiculo(true)}
              style={styles.toggleBtn}
            />
            <Button
              label="Não"
              variant={!comVeiculo ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => setComVeiculo(false)}
              style={styles.toggleBtn}
            />
          </View>
          <Text style={styles.toggleHint}>
            Esta informação ajuda na logística da operação.
          </Text>
        </Card>

        {/* Action buttons */}
        <View style={styles.actions}>
          <Button
            label="REGISTRAR ENTRADA"
            variant="primary"
            size="lg"
            fullWidth
            disabled={!checkinAvailability.canRegisterIn}
            loading={mutation.isPending && mutation.variables === 'IN'}
            onPress={() => handleCheckin('IN')}
          />
          <Button
            label="REGISTRAR SAÍDA"
            variant="danger"
            size="lg"
            fullWidth
            disabled={!checkinAvailability.canRegisterOut}
            loading={mutation.isPending && mutation.variables === 'OUT'}
            onPress={() => handleCheckin('OUT')}
          />
          {checkinAvailability.blockingReason && (
            <Text style={styles.encerradoNote}>
              {checkinAvailability.blockingReason}
            </Text>
          )}
        </View>

        <Text style={styles.gpsNote}>
          A localização GPS é registrada automaticamente se disponível, para fins de segurança.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.md },

  empty: {
    flex: 1, backgroundColor: colors.background.primary,
    alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, gap: spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  emptyText:  { fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20 },

  stateCard:  { gap: spacing.sm },
  stateLabel: { fontSize: 11, fontWeight: '700', color: colors.text.muted, letterSpacing: 1.2, textTransform: 'uppercase' },
  stateRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  stateDescription: { fontSize: 14, color: colors.text.secondary, flex: 1 },
  stateLoading:     { color: colors.text.muted, fontSize: 14 },
  warningCard: { backgroundColor: 'rgba(245,166,35,0.08)', borderColor: colors.status.standby, borderWidth: 1 },
  warningText: { color: colors.text.secondary, fontSize: 13, lineHeight: 18 },

  toggleLabel: { fontSize: 15, fontWeight: '600', color: colors.text.primary, marginBottom: spacing.sm },
  toggleRow:   { flexDirection: 'row', gap: spacing.sm },
  toggleBtn:   { flex: 1 },
  toggleHint:  { fontSize: 12, color: colors.text.muted, marginTop: spacing.xs },

  actions: { gap: spacing.sm },
  gpsNote: {
    fontSize: 11, color: colors.text.muted, textAlign: 'center', lineHeight: 16,
    paddingHorizontal: spacing.md,
  },
  faseBanner: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.08)',
  },
  faseLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: colors.brand.primary,
  },
  encerradoNote: {
    fontSize: 12, color: colors.status.out, textAlign: 'center', lineHeight: 16,
  },
});
