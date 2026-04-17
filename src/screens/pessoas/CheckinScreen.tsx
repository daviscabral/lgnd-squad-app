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
import { checkinService, CheckinTipo, CheckinFuncao } from '@/services/checkin.service';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, FLOATING_OPERATIONAL_HEADER_HEIGHT } from '@/components/ui/FloatingOperationalHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useAuthStore, hasRole } from '@/store/auth.store';

type CheckinErrorPresentation = {
  title: string;
  message: string;
};

function resolveCheckinErrorPresentation(err: any): CheckinErrorPresentation {
  const responseData = err?.response?.data;
  const errorData = responseData?.error ?? {};
  const code = String(errorData?.code ?? '');
  const backendMessage =
    errorData?.message ??
    (typeof responseData === 'string' ? responseData.slice(0, 220) : '') ??
    err?.message ??
    'Não foi possível registrar o check-in.';

  const fallback: CheckinErrorPresentation = {
    title: 'Check-in não concluído',
    message: backendMessage,
  };

  const map: Record<string, CheckinErrorPresentation> = {
    CHECKIN_EVENT_REQUIRED: {
      title: 'Evento não selecionado',
      message: 'Selecione a missão correta antes de registrar o check-in.',
    },
    CHECKIN_TYPE_INVALID: {
      title: 'Ação inválida',
      message: 'O app tentou enviar um tipo de check-in inválido. Feche e abra a tela novamente.',
    },
    CHECKIN_EVENT_UNAVAILABLE: {
      title: 'Evento indisponível',
      message: 'O evento selecionado está inativo, encerrado ou não foi encontrado. Atualize o evento ativo e tente de novo.',
    },
    CHECKIN_EVENT_CITY_NOT_CONFIGURED: {
      title: 'Evento sem localização',
      message: 'A cidade da missão ainda não foi configurada no painel. Um admin precisa ajustar o evento ou registrar manualmente.',
    },
    CHECKIN_GPS_CITY_UNAVAILABLE: {
      title: 'Localização não confirmada',
      message: 'O app não conseguiu identificar sua cidade pelo GPS. Confira a permissão de localização e tente novamente.',
    },
    CHECKIN_GPS_OUT_OF_CITY: {
      title: 'Fora da cidade da missão',
      message: 'Sua localização atual não bate com a cidade configurada para esta missão. Confirme a cidade/UF do evento no painel ou peça apoio ao admin.',
    },
    CHECKIN_GPS_OUT_OF_STATE: {
      title: 'UF divergente',
      message: 'A UF retornada pelo GPS está diferente da UF configurada para esta missão. Vale revisar o cadastro do evento.',
    },
    CHECKIN_LOCATION_VALIDATION_UNAVAILABLE: {
      title: 'Validação de localização indisponível',
      message: 'Não foi possível validar a localização agora. Tente novamente em instantes ou faça o registro manual para não travar a operação.',
    },
    CHECKIN_ALREADY_IN: {
      title: 'Entrada já registrada',
      message: 'Sua entrada já estava lançada neste evento. Se isso estiver errado, um admin pode revisar o último check-in.',
    },
    CHECKIN_ALREADY_OUT: {
      title: 'Saída já registrada',
      message: 'Sua saída já está registrada ou não há uma entrada aberta para encerrar.',
    },
    CHECKIN_REGISTER_FAILED: {
      title: 'Falha ao salvar',
      message: 'O sistema não conseguiu gravar o check-in agora. A missão não deve parar por isso: tente novamente ou use o registro manual.',
    },
    CHECKIN_FIRE_NO_MANUAL_OUT: {
      title: 'Saída automática',
      message: 'A saída do evento FIRE é registrada automaticamente quando o evento for encerrado.',
    },
    CHECKIN_FIRE_FUNCAO_REQUIRED: {
      title: 'Selecione sua função',
      message: 'Informe se você é participante ou servidor para registrar o check-in no evento FIRE.',
    },
    CHECKIN_FIRE_SERVIDOR_SEM_NUMERO_LGND: {
      title: 'Check-in como servidor bloqueado',
      message: 'Servidores precisam ter feito o FIRE anteriormente. O check-in como servidor requer número do LGND Squad cadastrado.',
    },
  };

  if (code && map[code]) {
    return {
      title: map[code].title,
      message: backendMessage !== map[code].message ? `${map[code].message}\n\nDetalhe: ${backendMessage}` : map[code].message,
    };
  }

  return fallback;
}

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
  const { user } = useAuthStore();
  const isAdmin = hasRole(user, 'admin');
  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    checkinEstado,
    checkinAvailability,
    checkinEstadoQuery,
  } = useOperationalContext({ withCheckinState: true });

  const isFire = eventoAtivo?.tipo === 'fire';

  const [comVeiculo, setComVeiculo] = useState(false);
  const [funcao, setFuncao] = useState<CheckinFuncao>('participante');

  const estado: CheckinTipo = checkinEstado ?? 'OUT';
  const estadoLoading = checkinEstadoQuery.isLoading;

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
          if (!isAdmin) {
            throw new Error('Permissão de localização é obrigatória para registrar check-in.');
          }

          return checkinService.checkin({
            evento_id: eventoAtivo!.id,
            tipo,
            com_veiculo: (!isFire && comVeiculo) ? 1 : 0,
            funcao: isFire ? funcao : undefined,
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

        if (!gpsCidade && !isAdmin) {
          throw new Error('Não foi possível confirmar sua cidade atual pelo GPS.');
        }
      } catch (error: any) {
        if (!isAdmin) {
          throw new Error(error?.message ?? 'Não foi possível validar sua localização atual.');
        }
      }

      return checkinService.checkin({
        evento_id: eventoAtivo!.id,
        tipo,
        com_veiculo: (!isFire && comVeiculo) ? 1 : 0,
        funcao: isFire ? funcao : undefined,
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
      const errorInfo = resolveCheckinErrorPresentation(err);
      Alert.alert(errorInfo.title, errorInfo.message);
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
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT + spacing.md, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        {/* Phase banner */}
        <View style={[styles.faseBanner, faseBannerStyle(eventoAtivo.fase)]}>
          <Text style={[styles.faseLabel, faseTextStyle(eventoAtivo.fase)]}>
            {faseLabel(eventoAtivo.fase)}
            {isFire ? '  •  EVENTO FIRE' : ''}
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

        {/* Seletor de função — apenas para eventos FIRE */}
        {isFire && estado === 'OUT' && (
          <Card>
            <Text style={styles.toggleLabel}>Minha função no FIRE</Text>
            <View style={styles.toggleRow}>
              <Button
                label="Participante"
                variant={funcao === 'participante' ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => setFuncao('participante')}
                style={styles.toggleBtn}
              />
              <Button
                label="Servidor"
                variant={funcao === 'servidor' ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => setFuncao('servidor')}
                style={styles.toggleBtn}
              />
            </View>
            <Text style={styles.toggleHint}>
              {funcao === 'servidor'
                ? 'Servidor: você vai facilitar o exercício (requer que já tenha feito o FIRE).'
                : 'Participante: você vai passar pelo exercício FIRE.'}
            </Text>
          </Card>
        )}

        {/* Veículo — apenas para eventos não-FIRE */}
        {!isFire && (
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
        )}

        {/* Botões de ação */}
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

          {/* Saída: apenas para eventos não-FIRE */}
          {!isFire && (
            <Button
              label="REGISTRAR SAÍDA"
              variant="danger"
              size="lg"
              fullWidth
              disabled={!checkinAvailability.canRegisterOut}
              loading={mutation.isPending && mutation.variables === 'OUT'}
              onPress={() => handleCheckin('OUT')}
            />
          )}

          {isFire && estado === 'IN' && (
            <Card style={styles.fireAutoCheckoutCard}>
              <Text style={styles.fireAutoCheckoutText}>
                A saída do evento FIRE é registrada automaticamente quando o evento for encerrado.
              </Text>
            </Card>
          )}

          {checkinAvailability.blockingReason && (
            <Text style={styles.encerradoNote}>
              {checkinAvailability.blockingReason}
            </Text>
          )}
        </View>

        <Text style={styles.gpsNote}>
          {isAdmin
            ? 'Para admin, o check-in pode ser feito mesmo sem validação completa de GPS.'
            : 'A localização GPS é registrada automaticamente se disponível, para fins de segurança.'}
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
});
