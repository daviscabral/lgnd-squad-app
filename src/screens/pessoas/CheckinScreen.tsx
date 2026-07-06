import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { useTranslation } from 'react-i18next';

import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { checkinService, CheckinTipo } from '@/services/checkin.service';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useAuthStore, hasRole } from '@/store/auth.store';
import { useNetworkStore } from '@/store/network.store';

type CheckinErrorPresentation = {
  title: string;
  message: string;
};

type TFunc = (key: string) => string;

function resolveCheckinErrorPresentation(err: any, t: TFunc): CheckinErrorPresentation {
  const responseData = err?.response?.data;
  const errorData = responseData?.error ?? {};
  const code = String(errorData?.code ?? '');
  const backendMessage: string =
    errorData?.message ??
    (typeof responseData === 'string' ? responseData.slice(0, 220) : '') ??
    err?.message ??
    t('checkin.generic_error');

  const fallback: CheckinErrorPresentation = {
    title: t('checkin.error.not_done'),
    message: backendMessage,
  };

  const codeMap: Record<string, [string, string]> = {
    CHECKIN_EVENT_REQUIRED: ['checkin.error.event_required_title', 'checkin.error.event_required'],
    CHECKIN_TYPE_INVALID: ['checkin.error.type_invalid_title', 'checkin.error.type_invalid'],
    CHECKIN_EVENT_UNAVAILABLE: ['checkin.error.event_unavailable_title', 'checkin.error.event_unavailable'],
    CHECKIN_EVENT_CITY_NOT_CONFIGURED: ['checkin.error.city_not_configured_title', 'checkin.error.city_not_configured'],
    CHECKIN_GPS_CITY_UNAVAILABLE: ['checkin.error.gps_city_unavailable_title', 'checkin.error.gps_city_unavailable'],
    CHECKIN_GPS_OUT_OF_CITY: ['checkin.error.gps_out_of_city_title', 'checkin.error.gps_out_of_city'],
    CHECKIN_GPS_OUT_OF_STATE: ['checkin.error.gps_out_of_state_title', 'checkin.error.gps_out_of_state'],
    CHECKIN_LOCATION_VALIDATION_UNAVAILABLE: ['checkin.error.location_validation_unavailable_title', 'checkin.error.location_validation_unavailable'],
    CHECKIN_ALREADY_IN: ['checkin.error.already_in_title', 'checkin.error.already_in'],
    CHECKIN_ALREADY_OUT: ['checkin.error.already_out_title', 'checkin.error.already_out'],
    CHECKIN_REGISTER_FAILED: ['checkin.error.register_failed_title', 'checkin.error.register_failed'],
    CHECKIN_FIRE_NO_MANUAL_OUT: ['checkin.error.fire_no_manual_out_title', 'checkin.error.fire_no_manual_out'],
    CHECKIN_FIRE_FUNCAO_REQUIRED: ['checkin.error.fire_funcao_required_title', 'checkin.error.fire_funcao_required'],
    CHECKIN_FIRE_ASSIGNMENT_REQUIRED: ['checkin.error.fire_assignment_required_title', 'checkin.error.fire_assignment_required'],
    CHECKIN_FIRE_FORA_DA_JANELA: ['checkin.error.fire_fora_da_janela_title', 'checkin.error.fire_fora_da_janela'],
    CHECKIN_NO_APPLICATION: ['prontidao.checkin.blocked_title', 'prontidao.checkin.blocked_no_application'],
    CHECKIN_APPLICATION_NOT_APPROVED: ['prontidao.checkin.blocked_title', 'prontidao.checkin.blocked_not_approved'],
    CHECKIN_DOCUMENTS_MISSING: ['prontidao.checkin.blocked_title', 'prontidao.checkin.blocked_documents'],
    CHECKIN_OUTSIDE_PERIOD: ['prontidao.checkin.blocked_title', 'prontidao.checkin.blocked_outside_period'],
  };

  if (code && codeMap[code]) {
    const [titleKey, msgKey] = codeMap[code];
    const localMsg = t(msgKey);
    return {
      title: t(titleKey),
      message: (backendMessage && backendMessage !== localMsg && !localMsg.includes(backendMessage))
        ? `${localMsg}\n\n${t('common.detail')}: ${backendMessage}`
        : localMsg,
    };
  }

  return fallback;
}

function missingRequirementLabel(requirement: string, t: TFunc): string {
  const labels: Record<string, string> = {
    passaporte_numero: 'checkin.missing.passport_number',
    passaporte_validade: 'checkin.missing.passport_expiry',
    civp_numero: 'checkin.missing.civp',
    vacina_febre_amarela: 'checkin.missing.yellow_fever',
    tem_seguro_viagem: 'checkin.missing.travel_insurance',
    seguro_viagem_operadora: 'checkin.missing.insurance_provider',
    seguro_viagem_numero: 'checkin.missing.insurance_policy',
    seguro_viagem_validade: 'checkin.missing.insurance_expiry',
  };

  const key = labels[requirement];
  return key ? t(key) : requirement;
}

function faseLabelKey(fase: string): string {
  if (fase === 'em_andamento') return 'event.phase.in_progress';
  if (fase === 'encerrado')    return 'event.phase.closed';
  return 'event.phase.pre';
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
  const { t } = useTranslation();
  const insets      = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const queryClient = useQueryClient();
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const isOffline = useNetworkStore((state) => state.isOffline);
  const isAdmin = hasRole(user, 'admin');
  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    checkinEstado,
    checkinAvailability,
    checkinEstadoQuery,
    refreshContext,
  } = useOperationalContext({ withCheckinState: true });
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: refreshContext,
  });

  const elegibilidadeQuery = useQuery({
    queryKey: ['checkin', 'elegibilidade', eventoAtivo?.id],
    queryFn: () => checkinService.elegibilidade(eventoAtivo!.id),
    enabled: !!eventoAtivo && !isOffline,
    staleTime: 60_000,
  });
  const elegibilidade = elegibilidadeQuery.data;

  const isFire = eventoAtivo?.tipo === 'fire';

  const [comVeiculo, setComVeiculo] = useState(false);

  const estado: CheckinTipo = checkinEstado ?? 'OUT';
  const estadoLoading = checkinEstadoQuery.isLoading;

  const mutation = useMutation({
    mutationFn: async (tipo: CheckinTipo) => {
      let lat: number | undefined;
      let lng: number | undefined;
      let acc: number | undefined;
      let gpsCidade: string | undefined;
      let gpsEstado: string | undefined;

      // FIRE events: server skips location validation for participante in the 24h window
      // and for servidor always — so client-side GPS errors must not block them.
      // Events with no city configured have no GPS constraint to enforce either.
      const eventHasNoLocation = !eventoAtivo?.end_cidade;
      const skipClientLocationErrors = isAdmin || isFire || eventHasNoLocation;

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (!skipClientLocationErrors) {
            throw new Error(t('checkin.location_required'));
          }

          return checkinService.checkin({
            evento_id: eventoAtivo!.id,
            tipo,
            com_veiculo: (!isFire && !!eventoAtivo?.missao_permite_veiculo && comVeiculo) ? 1 : 0,
          });
        }

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
        acc = loc.coords.accuracy ?? undefined;

        const reverse = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const geo = reverse[0];
        gpsCidade = geo?.city ?? geo?.district ?? geo?.subregion ?? undefined;
        gpsEstado = geo?.region ?? undefined;

        if (!gpsCidade && !skipClientLocationErrors) {
          throw new Error(t('checkin.city_unavailable'));
        }
      } catch (error: any) {
        if (!skipClientLocationErrors) {
          throw new Error(error?.message ?? t('checkin.location_error'));
        }
      }

      return checkinService.checkin({
        evento_id: eventoAtivo!.id,
        tipo,
        com_veiculo: (!isFire && !!eventoAtivo?.missao_permite_veiculo && comVeiculo) ? 1 : 0,
        lat,
        lng,
        acc,
        gps_cidade: gpsCidade,
        gps_estado: gpsEstado,
      });
    },
    onSuccess: (result) => {
      queryClient.setQueryData(['checkin', 'estado', eventoAtivo?.id], {
        estado: result.estado,
        evento_id: eventoAtivo!.id,
        usuario_id: 0,
        is_fire: result.is_fire,
        funcao: result.funcao,
      });
    },
    onError: (err: any) => {
      const errorInfo = resolveCheckinErrorPresentation(err, t);
      Alert.alert(errorInfo.title, errorInfo.message);
    },
  });

  const handleCheckin = (tipo: CheckinTipo) => {
    if (isOffline) {
      Alert.alert('Sem internet', 'O app está offline. O check-in fica disponível apenas para leitura até a conexão voltar.');
      return;
    }

    Alert.alert(
      tipo === 'IN' ? t('checkin.register_in') : t('checkin.register_out'),
      eventoAtivo?.nome,
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), style: tipo === 'IN' ? 'default' : 'destructive', onPress: () => mutation.mutate(tipo) },
      ],
    );
  };

  if (!eventoAtivo) {
    return (
      <View style={styles.empty}>
        <MaterialCommunityIcons name="calendar-remove" size={48} color={colors.text.muted} />
        <Text style={styles.emptyTitle}>{t('checkin.no_event_title')}</Text>
        <Text style={styles.emptyText}>{t('checkin.no_event_text')}</Text>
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
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        {/* Phase banner */}
        <View style={[styles.faseBanner, faseBannerStyle(eventoAtivo.fase)]}>
          <Text style={[styles.faseLabel, faseTextStyle(eventoAtivo.fase)]}>
            {t(faseLabelKey(eventoAtivo.fase))}
            {isFire ? `  •  ${t('checkin.fire_badge')}` : ''}
          </Text>
        </View>

        {/* Current state */}
        <Card style={styles.stateCard}>
          <Text style={styles.stateLabel}>{t('checkin.current_status')}</Text>
          {estadoLoading ? (
            <Text style={styles.stateLoading}>{t('checkin.checking')}</Text>
          ) : (
            <View style={styles.stateRow}>
              <StatusBadge status={checkinEstado === 'IN' ? 'IN' : checkinEstado === 'OUT' ? 'OUT' : 'STANDBY'} />
              <Text style={styles.stateDescription}>
                {checkinEstado === 'IN'
                  ? t('checkin.present')
                  : checkinEstado === 'OUT'
                    ? t('checkin.absent')
                    : t('checkin.status_unknown')}
              </Text>
            </View>
          )}
        </Card>

        {checkinAvailability.warning && (
          <Card style={styles.warningCard}>
            <Text style={styles.warningText}>{checkinAvailability.warning}</Text>
          </Card>
        )}

        {/* Veículo — apenas para eventos não-FIRE que permitem veículo */}
        {!isFire && !!eventoAtivo?.missao_permite_veiculo && (
          <Card>
            <Text style={styles.toggleLabel}>{t('checkin.has_vehicle')}</Text>
            <View style={styles.toggleRow}>
              <Button
                label={t('checkin.yes')}
                variant={comVeiculo ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => setComVeiculo(true)}
                disabled={isOffline}
                style={styles.toggleBtn}
              />
              <Button
                label={t('checkin.no')}
                variant={!comVeiculo ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => setComVeiculo(false)}
                disabled={isOffline}
                style={styles.toggleBtn}
              />
            </View>
            <Text style={styles.toggleHint}>{t('checkin.vehicle_hint')}</Text>
          </Card>
        )}

        {/* Botões de ação ou card de bloqueio por elegibilidade */}
        {elegibilidade && !elegibilidade.canCheckIn ? (
          <Card style={styles.blockedCard}>
            <View style={styles.blockedHeader}>
              <MaterialCommunityIcons name="lock-outline" size={20} color={colors.status.out} />
              <Text style={styles.blockedTitle}>{t('prontidao.checkin.blocked_title')}</Text>
            </View>

            <Text style={styles.blockedMessage}>
              {elegibilidade.message
                || (elegibilidade.reason === 'CHECKIN_NO_APPLICATION' && t('prontidao.checkin.blocked_no_application'))
                || (elegibilidade.reason === 'CHECKIN_APPLICATION_NOT_APPROVED' && t('prontidao.checkin.blocked_not_approved'))
                || (elegibilidade.reason === 'CHECKIN_DOCUMENTS_MISSING' && t('prontidao.checkin.blocked_documents'))
                || (elegibilidade.reason === 'CHECKIN_OUTSIDE_PERIOD' && t('prontidao.checkin.blocked_outside_period'))}
            </Text>

            {elegibilidade.reason === 'CHECKIN_DOCUMENTS_MISSING' && elegibilidade.missingRequirements && elegibilidade.missingRequirements.length > 0 && (
              <View style={styles.missingList}>
                {elegibilidade.missingRequirements.map((req) => (
                  <Text key={req} style={styles.missingItem}>{`• ${missingRequirementLabel(req, t)}`}</Text>
                ))}
              </View>
            )}

            <Button
              label={
                elegibilidade.nextAction === 'VIEW_APPLICATION'
                  ? t('prontidao.checkin.view_status_cta')
                  : elegibilidade.nextAction === 'COMPLETE_APPLICATION'
                    ? t('prontidao.checkin.complete_application_cta')
                    : t('prontidao.checkin.apply_cta')
              }
              variant="secondary"
              size="md"
              fullWidth
              onPress={() => {
                if (elegibilidade.nextAction === 'VIEW_APPLICATION') {
                  navigation.navigate('ProntidaoFlow', {
                    screen: 'MissaoStatus',
                    params: { eventoId: eventoAtivo.id },
                  });
                } else if (elegibilidade.nextAction === 'COMPLETE_APPLICATION') {
                  navigation.navigate('ProntidaoFlow', {
                    screen: 'MissaoForm',
                    params: { eventoId: eventoAtivo.id },
                  });
                } else {
                  navigation.navigate('ProntidaoFlow', {
                    screen: 'MissaoEntry',
                    params: {
                      eventoId: eventoAtivo.id,
                      internacional: eventoAtivo.tipo === 'internacional',
                      missaoNome: eventoAtivo.nome,
                    },
                  } as any);
                }
              }}
            />
          </Card>
        ) : (
          <View style={styles.actions}>
            <Button
              label={t('checkin.register_in_btn')}
              variant="primary"
              size="lg"
              fullWidth
              disabled={!checkinAvailability.canRegisterIn || isOffline}
              loading={mutation.isPending && mutation.variables === 'IN'}
              onPress={() => handleCheckin('IN')}
            />

            {/* Saída: apenas para eventos não-FIRE */}
            {!isFire && (
              <Button
                label={t('checkin.register_out_btn')}
                variant="danger"
                size="lg"
                fullWidth
                disabled={!checkinAvailability.canRegisterOut || isOffline}
                loading={mutation.isPending && mutation.variables === 'OUT'}
                onPress={() => handleCheckin('OUT')}
              />
            )}

            {isFire && estado === 'IN' && (
              <Card style={styles.fireAutoCheckoutCard}>
                <Text style={styles.fireAutoCheckoutText}>{t('checkin.fire_auto_checkout')}</Text>
              </Card>
            )}

            {checkinAvailability.blockingReason && (
              <Text style={styles.encerradoNote}>
                {checkinAvailability.blockingReason}
              </Text>
            )}
          </View>
        )}

        <Text style={styles.gpsNote}>
          {isAdmin ? t('checkin.gps_note_admin') : t('checkin.gps_note_normal')}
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

  fireAutoCheckoutCard: {
    backgroundColor: 'rgba(61,220,151,0.06)',
    borderColor: colors.status.active,
    borderWidth: 1,
  },
  fireAutoCheckoutText: {
    fontSize: 13, color: colors.text.secondary, textAlign: 'center', lineHeight: 18,
  },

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

  blockedCard: {
    borderColor: colors.status.out,
    borderWidth: 1,
    backgroundColor: 'rgba(220,53,69,0.06)',
    gap: spacing.sm,
  },
  blockedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  blockedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.status.out,
  },
  blockedMessage: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  missingList: {
    gap: 2,
  },
  missingItem: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
});
