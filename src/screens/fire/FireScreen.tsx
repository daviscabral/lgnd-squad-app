import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity, AppState, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as Sentry from '@sentry/react-native';

import { fireService, FireExercicio, FireExercicioData, FireLiveResponse, FireLocationsResponse, FirePassage, FireScanResult, FireSquadMember, FireStation, FireUserLocation } from '@/services/fire.service';
import { getNextStation } from '@/features/fire/getNextStation';
import { FireStationScanModal } from '@/screens/fire/FireStationScanModal';
import { Button }       from '@/components/ui/Button';
import { Card }         from '@/components/ui/Card';
import { BottomSheet }  from '@/components/ui/BottomSheet';
import { LeafletMapView, LeafletMarker } from '@/components/fire/LeafletMapView';
import { NextStationMapCard } from '@/components/fire/NextStationMapCard';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { hasRole, useAuthStore } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';
import { colors }       from '@/theme/colors';
import { spacing }      from '@/theme/spacing';

// ── Internal state machine ────────────────────────────────────────────────────

type ScreenMode =
  | { mode: 'overview' }
  | { mode: 'result'; result: FireScanResult };

type ManagerViewState =
  | { mode: 'list' }
  | { mode: 'squad'; squadId: number };

// ── Helpers ───────────────────────────────────────────────────────────────────

const SQUAD_STATUS_LABEL: Record<string, string> = {
  nao_iniciado:    'Não iniciado',
  aguardando:       'Pronto para iniciar',
  em_deslocamento:  'Em deslocamento',
  em_estacao:       'Em estação',
  finalizado:       'Finalizado!',
};

const SQUAD_STATUS_COLOR: Record<string, string> = {
  nao_iniciado:    colors.text.muted,
  aguardando:       colors.text.muted,
  em_deslocamento:  '#4FC3F7',
  em_estacao:       colors.status.standby,
  finalizado:       colors.status.active,
};

function memberRoleLabel(role: FireSquadMember['role']): string {
  if (role === 'lider') return 'Líder';
  if (role === 'sub_lider') return 'Sub-líder';
  return 'Membro';
}

function passageBelongsToSquad(passage: FirePassage, squadId: number, equipeId?: number | null): boolean {
  if (equipeId && Number(passage.equipe_id ?? 0) === equipeId) {
    return true;
  }
  return Number(passage.squad_id) === squadId;
}

function formatElapsed(sec: number | null): string {
  if (sec === null || sec < 0) return '';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s > 0 ? `${m}min ${s}s` : `${m}min`;
}

function buildProofFileName(stationCode: string, index: number): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `fire-proof-${stationCode.toLowerCase()}-${timestamp}-${index}.jpg`;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// err.response.data.error.message covers axios responses; err.message covers
// ApiRequestError from postMultipart (timeouts, non-JSON responses, network
// failures) — without this fallback those all collapse into the same
// uninformative default message, hiding the real cause (e.g. "Request timed
// out") from both the user and Sentry.
function extractApiErrorMessage(err: unknown, fallback: string): string {
  const axiosMessage = (err as any)?.response?.data?.error?.message;
  if (typeof axiosMessage === 'string' && axiosMessage !== '') {
    return axiosMessage;
  }

  const errorMessage = err instanceof Error ? err.message : null;
  if (errorMessage) {
    return errorMessage;
  }

  return fallback;
}

// ── Main Component ────────────────────────────────────────────────────────────

export function FireScreen() {
  const { t } = useTranslation();
  const insets      = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const isFireManager = hasRole(currentUser, 'superadmin') || hasRole(currentUser, 'admin_fire');

  const [screenMode, setScreenMode] = useState<ScreenMode>({ mode: 'overview' });
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedEventoId, setSelectedEventoId] = useState<number | null>(null);
  const [selectedExercicioId, setSelectedExercicioId] = useState<number | null>(null);
  const [exerciseDropdownOpen, setExerciseDropdownOpen] = useState(false);
  const [managerView, setManagerView] = useState<ManagerViewState>({ mode: 'list' });
  const [proofPhotos, setProofPhotos] = useState<Array<{ uri: string; name: string }>>([]);
  const [qrScannerVisible, setQrScannerVisible] = useState(false);
  const appState = useRef(AppState.currentState);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');
  const lastLocationSentAt = useRef(0);

  // Request GPS permission on mount
  useEffect(() => {
    Location.requestForegroundPermissionsAsync();
  }, []);

  // Refetch when app comes back to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        queryClient.invalidateQueries({ queryKey: ['fire', 'exercicio'] });
        queryClient.invalidateQueries({ queryKey: ['fire', 'live'] });
        queryClient.invalidateQueries({ queryKey: ['fire', 'locations'] });
      }
      appState.current = next;
      setIsAppActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  const dismissResult = useCallback(() => {
    setScreenMode({ mode: 'overview' });
  }, []);

  // Auto-dismiss result after 8 seconds; invalidate immediately so data refreshes in background
  useEffect(() => {
    if (screenMode.mode === 'result') {
      queryClient.invalidateQueries({ queryKey: ['fire', 'exercicio'] });
      if (screenMode.result.event === 'checkin') {
        // Aguarda envio da foto antes de dispensar
        return undefined;
      }
      const t = setTimeout(dismissResult, 8000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [screenMode, dismissResult, queryClient]);

  // ── Data ─────────────────────────────────────────────────────────────────

  const fireExercisesQuery = useQuery<{ exercicios: FireExercicio[] }>({
    queryKey: ['fire', 'exercicios'],
    queryFn: fireService.exercicios,
    enabled: isFireManager,
    staleTime: 30_000,
  });

  const fireEvents = (fireExercisesQuery.data?.exercicios ?? []).reduce<Evento[]>((acc, exercicio) => {
    const eventoId = Number(exercicio.evento_id ?? 0);
    const eventoNome = String(exercicio.evento_nome ?? '');
    if (eventoId > 0 && eventoNome && !acc.some((item) => item.id === eventoId)) {
      const hasActive = (fireExercisesQuery.data?.exercicios ?? []).some((item) => Number(item.evento_id ?? 0) === eventoId && item.status === 'ativo');
      acc.push({
        id: eventoId,
        nome: eventoNome,
        fase: hasActive ? 'em_andamento' : 'pre_evento',
        tipo: 'fire',
      });
    }
    return acc;
  }, []);

  const filteredExercises = (fireExercisesQuery.data?.exercicios ?? []).filter((exercicio) => (
    selectedEventoId === null || Number(exercicio.evento_id ?? 0) === selectedEventoId
  ));

  useEffect(() => {
    if (!isFireManager) {
      return;
    }

    if (selectedEventoId === null && fireEvents.length > 0) {
      setSelectedEventoId(fireEvents[0].id);
      return;
    }

    if (selectedEventoId !== null && !fireEvents.some((evento) => evento.id === selectedEventoId)) {
      setSelectedEventoId(fireEvents[0]?.id ?? null);
    }
  }, [fireEvents, isFireManager, selectedEventoId]);

  useEffect(() => {
    if (!isFireManager) {
      return;
    }

    if (selectedExercicioId === null && filteredExercises.length > 0) {
      const activeExercise = filteredExercises.find((item) => item.status === 'ativo') ?? filteredExercises[0];
      setSelectedExercicioId(activeExercise?.id ?? null);
      return;
    }

    if (selectedExercicioId !== null && !filteredExercises.some((item) => item.id === selectedExercicioId)) {
      const activeExercise = filteredExercises.find((item) => item.status === 'ativo') ?? filteredExercises[0];
      setSelectedExercicioId(activeExercise?.id ?? null);
    }
  }, [filteredExercises, isFireManager, selectedExercicioId]);

  const fireLiveQuery = useQuery<FireLiveResponse>({
    queryKey: ['fire', 'live', selectedExercicioId],
    queryFn: () => fireService.live(selectedExercicioId ?? undefined),
    enabled: isFireManager && selectedExercicioId !== null,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const fireLocationsQuery = useQuery<FireLocationsResponse>({
    queryKey: ['fire', 'locations', selectedExercicioId],
    queryFn: () => fireService.locations(selectedExercicioId ?? undefined, selectedEventoId ?? undefined),
    enabled: isFireManager && selectedExercicioId !== null,
    staleTime: 3_000,
    refetchInterval: 5_000,
  });

  const managerSquadDetailQuery = useQuery<FireExercicioData>({
    queryKey: ['fire', 'exercicio', 'manager-squad', selectedExercicioId, managerView.mode === 'squad' ? managerView.squadId : null],
    queryFn: () => fireService.exercicio(
      selectedExercicioId ?? undefined,
      managerView.mode === 'squad' ? managerView.squadId : undefined,
    ),
    enabled: isFireManager && selectedExercicioId !== null && managerView.mode === 'squad',
    staleTime: 10_000,
  });

  const { data, isLoading, isError, refetch, isFetching } = useQuery<FireExercicioData>({
    queryKey: ['fire', 'exercicio'],
    queryFn:  () => fireService.exercicio(),
    enabled: !isFireManager,
    refetchInterval: !isFireManager && screenMode.mode === 'overview' ? 30_000 : false,
  });

  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: async () => {
      const tasks: Array<Promise<unknown>> = [];

      if (isFireManager) {
        tasks.push(fireExercisesQuery.refetch());
        if (selectedExercicioId !== null) {
          tasks.push(fireLiveQuery.refetch());
          tasks.push(fireLocationsQuery.refetch());
        }
        if (managerView.mode === 'squad') {
          tasks.push(managerSquadDetailQuery.refetch());
        }
      } else {
        tasks.push(refetch());
      }

      await Promise.all(tasks);
    },
  });

  useEffect(() => {
    if (!isFireManager) {
      return;
    }

    setManagerView({ mode: 'list' });
  }, [isFireManager, selectedExercicioId]);

  // ── Scan mutation ─────────────────────────────────────────────────────────

  const scanMutation = useMutation({
    mutationFn: async (stationCode: string) => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Permissão de localização necessária para o check-in/check-out.');
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      return fireService.scan(stationCode, loc.coords.latitude, loc.coords.longitude);
    },
    onSuccess: (result) => {
      setScreenMode({ mode: 'result', result });
    },
    onError: (err: any) => {
      Sentry.captureException(err, { tags: { feature: 'fire_scan' } });
      const msg = extractApiErrorMessage(err, 'Erro ao registrar scan. Tente novamente.');
      Alert.alert('Erro', msg, [
        { text: 'OK', onPress: () => setScreenMode({ mode: 'overview' }) },
      ]);
    },
  });

  const messengerMutation = useMutation({
    mutationFn: async (usuarioId: number | null) => fireService.assignMessenger(usuarioId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fire', 'exercicio'] });
    },
    onError: (err: any) => {
      Sentry.captureException(err, { tags: { feature: 'fire_mensageiro' } });
      const msg = extractApiErrorMessage(err, 'Não foi possível atualizar o mensageiro.');
      Alert.alert('Erro', msg);
    },
  });

  const proofMutation = useMutation({
    mutationFn: async ({ photos, lat, lng }: {
      photos: Array<{ uri: string; name: string }>;
      lat: number;
      lng: number;
    }) => fireService.uploadProofs({
      files: photos.map((photo) => ({ uri: photo.uri, name: photo.name, mimeType: 'image/jpeg' })),
      lat,
      lng,
    }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['fire', 'exercicio'] });
      setProofPhotos([]);
      setScreenMode({ mode: 'result', result });
    },
    onError: (err: any) => {
      Sentry.captureException(err, { tags: { feature: 'fire_prova' } });
      const msg = extractApiErrorMessage(err, 'Não foi possível enviar as fotos de comprovação.');
      Alert.alert('Erro', msg);
    },
  });

  const exercicio = data?.exercicio ?? null;
  const squad = data?.squad ?? null;
  const stations = data?.stations ?? [];
  const members = data?.members ?? [];
  const passages = data?.passages ?? [];
  const open_passage = data?.open_passage ?? null;
  const nextStation = getNextStation(stations, passages, open_passage);
  const locationEventoId = Number((!isFireManager ? data?.exercicio?.evento_id : selectedEventoId) ?? 0);

  useEffect(() => {
    if (!isAppActive || isOffline || locationEventoId <= 0) {
      return undefined;
    }

    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    const startWatch = async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted || cancelled) {
        return;
      }

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10_000,
          distanceInterval: 10,
        },
        (loc) => {
          const lat = loc.coords.latitude;
          const lng = loc.coords.longitude;
          setUserLocation({ lat, lng });

          const now = Date.now();
          if (now - lastLocationSentAt.current < 10_000) {
            return;
          }
          lastLocationSentAt.current = now;

          fireService.sendLocation({
            evento_id: locationEventoId,
            lat,
            lng,
            acc: loc.coords.accuracy ?? null,
          }).catch(() => {
            // Best-effort heartbeat; scan/check-in flows still surface blocking GPS errors.
          });
        },
      );
    };

    startWatch().catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [isAppActive, isOffline, locationEventoId]);

  const liveLocationMarkers = useMemo<LeafletMarker[]>(() => {
    return (fireLocationsQuery.data?.locations ?? []).reduce<LeafletMarker[]>((acc, location: FireUserLocation) => {
      const lat = numberOrNull(location.lat);
      const lng = numberOrNull(location.lng);
      if (lat === null || lng === null) {
        return acc;
      }

      acc.push({
        lat,
        lng,
        label: location.equipe_nome ? `${location.nome} • ${location.equipe_nome}` : location.nome,
        color: '#4A90D9',
        pulse: true,
      });
      return acc;
    }, []);
  }, [fireLocationsQuery.data?.locations]);

  const renderSquadOverviewContent = ({
    exercicioData,
    squadData,
    stationsData,
    membersData,
    passagesData,
    openPassageData,
    nextStationData,
    onRefresh,
    refreshing,
    readOnly = false,
    headerLabel = 'FIRE',
    backAction,
  }: {
    exercicioData: FireExercicio;
    squadData: NonNullable<FireExercicioData['squad']>;
    stationsData: FireStation[];
    membersData: FireSquadMember[];
    passagesData: FirePassage[];
    openPassageData: FirePassage | null;
    nextStationData: FireStation | null;
    onRefresh: () => void;
    refreshing: boolean;
    readOnly?: boolean;
    headerLabel?: string;
    backAction?: () => void;
  }) => {
    const visitedStationIds = new Set(passagesData.filter((p) => p.closed_at !== null).map((p) => p.station_id));
    const visitedCountLocal = visitedStationIds.size;
    const totalCountLocal = stationsData.length;
    const progressPctLocal = totalCountLocal > 0 ? visitedCountLocal / totalCountLocal : 0;
    const canAssignMessengerLocal = !readOnly
      && exercicioData.status === 'ativo'
      && currentUser?.id === squadData.leaderUserId;
    const hasPendingProofLocal = openPassageData !== null;
    const canScanLocal = !readOnly
      && exercicioData.status === 'ativo'
      && squadData.status !== 'finalizado'
      && nextStationData !== null
      && !hasPendingProofLocal
      && !proofMutation.isPending;
    const squadStatusColorLocal = SQUAD_STATUS_COLOR[squadData.status] ?? colors.text.muted;
    const requiresQrScanLocal = exercicioData.checkin_mode === 'qr';

    return (
      <>
        <Card style={styles.fireOverviewHeaderCard}>
          <View style={styles.managerTopRow}>
            <View style={styles.managerTitleBlock}>
              <Text style={styles.managerEyebrow}>{headerLabel}</Text>
              <Text style={styles.managerTitle}>{exercicioData.nome}</Text>
              {readOnly && (
                <Text style={styles.managerSubtitle}>
                  Acompanhando a visão operacional atual deste squad.
                </Text>
              )}
            </View>
            <View style={styles.headerActions}>
              {backAction && (
                <TouchableOpacity onPress={backAction} style={styles.backBtn}>
                  <MaterialCommunityIcons name="arrow-left" size={20} color={colors.text.secondary} />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onRefresh} disabled={refreshing} style={styles.refreshBtn}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={20}
                  color={refreshing ? colors.text.muted : colors.text.secondary}
                />
              </TouchableOpacity>
            </View>
          </View>
        </Card>

        <Card style={styles.squadCard}>
          <View style={styles.squadHeader}>
            {squadData.cor ? (
              <View style={[styles.squadDot, { backgroundColor: squadData.cor }]} />
            ) : (
              <MaterialCommunityIcons name="shield-sword" size={20} color={colors.brand.primary} />
            )}
            <Text style={styles.squadName}>{squadData.nome}</Text>
          </View>
          <View style={[styles.statusPill, { borderColor: squadStatusColorLocal }]}>
            <Text style={[styles.statusPillText, { color: squadStatusColorLocal }]}>
              {SQUAD_STATUS_LABEL[squadData.status] ?? squadData.status}
            </Text>
          </View>
          {openPassageData && (
            <View style={styles.currentStationRow}>
              <MaterialCommunityIcons name="map-marker-radius" size={16} color={colors.status.standby} />
              <Text style={styles.currentStationLabel}>
                Estação atual: {openPassageData.station_nome ?? `#${openPassageData.station_id}`}
              </Text>
            </View>
          )}
          {nextStationData && (
            <View style={styles.nextStationRow}>
              <MaterialCommunityIcons
                name={openPassageData ? 'flag-checkered' : 'map-marker-path'}
                size={16}
                color={colors.brand.primary}
              />
              <Text style={styles.nextStationLabel}>
                {openPassageData ? 'Próxima estação:' : 'Próxima estação atribuída:'} {nextStationData.nome}
              </Text>
            </View>
          )}
          {!!squadData.leaderName && (
            <View style={styles.nextStationRow}>
              <MaterialCommunityIcons name="account-star-outline" size={16} color={colors.text.secondary} />
              <Text style={styles.infoLabel}>Líder: {squadData.leaderName}</Text>
            </View>
          )}
          {!!squadData.messengerName && (
            <View style={styles.nextStationRow}>
              <MaterialCommunityIcons name="message-badge-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.nextStationLabel}>Mensageiro: {squadData.messengerName}</Text>
            </View>
          )}
        </Card>

        {canAssignMessengerLocal && membersData.length > 0 && (
          <Card style={styles.messengerCard}>
            <Text style={styles.messengerTitle}>Mensageiro do dia</Text>
            <View style={styles.messengerOptions}>
              {membersData.map((member) => {
                const selected = Number(squadData.messengerUserId ?? 0) === member.usuario_id;
                return (
                  <TouchableOpacity
                    key={member.usuario_id}
                    style={[styles.messengerOption, selected && styles.messengerOptionActive]}
                    activeOpacity={0.85}
                    onPress={() => messengerMutation.mutate(selected ? null : member.usuario_id)}
                    disabled={messengerMutation.isPending}
                  >
                    <Text style={[styles.messengerOptionName, selected && styles.messengerOptionNameActive]}>
                      {member.nome}
                    </Text>
                    <Text style={styles.messengerOptionRole}>{memberRoleLabel(member.role)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>
        )}

        <Card>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>PROGRESSO</Text>
            <Text style={styles.progressCount}>{visitedCountLocal} / {totalCountLocal}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(progressPctLocal * 100)}%` as any }]} />
          </View>
        </Card>

        {hasPendingProofLocal && (
          <Card style={styles.proofCard}>
            <View style={styles.proofHeader}>
              <MaterialCommunityIcons name="camera-outline" size={20} color={colors.brand.primary} />
              <Text style={styles.proofTitle}>Prova pendente</Text>
            </View>
            <Text style={styles.emptyText}>
              Envie uma ou mais fotos da estação {openPassageData?.station_nome ?? nextStationData?.nome ?? ''} para concluir a missão atual.
            </Text>
            {!readOnly && (
              <>
                {proofPhotos.length > 0 && (
                  <View style={styles.proofThumbRow}>
                    {proofPhotos.map((photo, index) => (
                      <View key={photo.uri} style={styles.proofThumbWrap}>
                        <Image source={{ uri: photo.uri }} style={styles.proofThumb} />
                        <TouchableOpacity
                          style={styles.proofThumbRemove}
                          onPress={() => removeProofPhoto(index)}
                          disabled={proofMutation.isPending}
                        >
                          <MaterialCommunityIcons name="close-circle" size={18} color={colors.status.critical} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
                <Button
                  label={proofPhotos.length > 0 ? 'TIRAR MAIS UMA FOTO' : 'TIRAR FOTO DA PROVA'}
                  variant="secondary"
                  fullWidth
                  onPress={() => openPassageData?.station_code && addProofPhoto(openPassageData.station_code)}
                  onLongPress={simulateProof}
                  delayLongPress={5000}
                  disabled={proofMutation.isPending}
                />
                {proofPhotos.length > 0 && (
                  <Button
                    label={proofMutation.isPending ? 'ENVIANDO...' : `ENVIAR ${proofPhotos.length} FOTO${proofPhotos.length > 1 ? 'S' : ''}`}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.sm }}
                    onPress={submitProofPhotos}
                    disabled={proofMutation.isPending}
                  />
                )}
              </>
            )}
          </Card>
        )}

        {nextStationData && !hasPendingProofLocal && (
          <NextStationMapCard
            station={nextStationData}
            userLat={userLocation?.lat}
            userLng={userLocation?.lng}
          />
        )}

        {canScanLocal && (
          <Button
            label={
              scanMutation.isPending
                ? 'REGISTRANDO...'
                : requiresQrScanLocal
                  ? 'ESCANEAR QR DA ESTAÇÃO'
                  : 'CHECK-IN NA ESTAÇÃO'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={scanMutation.isPending}
            disabled={scanMutation.isPending}
            onPress={() => {
              if (!nextStationData) {
                return;
              }
              if (requiresQrScanLocal) {
                setQrScannerVisible(true);
              } else {
                scanMutation.mutate(nextStationData.code);
              }
            }}
          />
        )}

        <FireStationScanModal
          visible={qrScannerVisible}
          onScanned={(stationCode) => {
            setQrScannerVisible(false);
            scanMutation.mutate(stationCode);
          }}
          onClose={() => setQrScannerVisible(false)}
        />

        {!canScanLocal && !readOnly && (
          <View style={styles.finishedBanner}>
            <MaterialCommunityIcons
              name={nextStationData === null || squadData.status === 'finalizado' ? 'trophy' : 'lock-outline'}
              size={28}
              color={nextStationData === null || squadData.status === 'finalizado' ? '#FFD700' : colors.text.muted}
            />
            <Text style={styles.finishedText}>
              {squadData.status === 'finalizado'
                ? 'Exercício concluído!'
                : hasPendingProofLocal
                  ? 'A próxima estação será liberada após o envio da foto da prova.'
                  : nextStationData === null
                    ? 'Exercício concluído!'
                    : 'O exercício FIRE não está mais aceitando scans.'}
            </Text>
          </View>
        )}
      </>
    );
  };

  if (isFireManager) {
    const liveData = fireLiveQuery.data;
    const selectedExercise = (fireExercisesQuery.data?.exercicios ?? []).find((item) => item.id === selectedExercicioId) ?? null;
    const selectedFireEvent = fireEvents.find((evento) => evento.id === selectedEventoId) ?? null;
    const managerSquadData = managerSquadDetailQuery.data;
    const managerSquadErrorMessage =
      (managerSquadDetailQuery.error as any)?.response?.data?.error?.message
      ?? (managerSquadDetailQuery.error as Error | null)?.message
      ?? 'Não foi possível carregar a visão deste squad para o exercício selecionado.';

    if (managerView.mode === 'squad') {
      return (
        <View style={styles.flex}>
          <FloatingOperationalHeader
            eventoAtivo={selectedFireEvent}
            eventosDisponiveis={fireEvents}
            onSelectEvento={(evento) => setSelectedEventoId(evento.id)}
          />
          <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
          <ScrollView
            onScroll={scrollRefresh.onScroll}
            scrollEventThrottle={scrollRefresh.scrollEventThrottle}
            contentContainerStyle={[styles.content, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.xl }]}
          >
            {!!managerSquadDetailQuery.isError && (
              <Card>
                <Text style={styles.emptyTitle}>Squad indisponível</Text>
                <Text style={styles.emptyText}>{managerSquadErrorMessage}</Text>
                <Button
                  label="Voltar para lista"
                  variant="secondary"
                  onPress={() => setManagerView({ mode: 'list' })}
                  style={{ marginTop: spacing.md }}
                />
              </Card>
            )}

            {managerSquadDetailQuery.isLoading && (
              <Card>
                <Text style={styles.emptyTitle}>Carregando squad</Text>
                <Text style={styles.emptyText}>Buscando a situação operacional atual deste squad.</Text>
              </Card>
            )}

            {!managerSquadDetailQuery.isError && !managerSquadDetailQuery.isLoading && !managerSquadData?.squad && (
              <Card>
                <Text style={styles.emptyTitle}>Squad indisponível</Text>
                <Text style={styles.emptyText}>Este squad não retornou dados operacionais para o exercício selecionado.</Text>
                <Button
                  label="Voltar para lista"
                  variant="secondary"
                  onPress={() => setManagerView({ mode: 'list' })}
                  style={{ marginTop: spacing.md }}
                />
              </Card>
            )}

            {!!managerSquadData?.squad && renderSquadOverviewContent({
              exercicioData: managerSquadData.exercicio,
              squadData: managerSquadData.squad,
              stationsData: managerSquadData.stations,
              membersData: managerSquadData.members,
              passagesData: managerSquadData.passages,
              openPassageData: managerSquadData.open_passage,
              nextStationData: getNextStation(
                managerSquadData.stations,
                managerSquadData.passages,
                managerSquadData.open_passage,
              ),
              onRefresh: () => managerSquadDetailQuery.refetch(),
              refreshing: managerSquadDetailQuery.isFetching,
              readOnly: true,
              headerLabel: 'FIRE • SQUAD',
              backAction: () => setManagerView({ mode: 'list' }),
            })}
          </ScrollView>
        </View>
      );
    }

    return (
      <View style={styles.flex}>
        <FloatingOperationalHeader
          eventoAtivo={selectedFireEvent}
          eventosDisponiveis={fireEvents}
          onSelectEvento={(evento) => setSelectedEventoId(evento.id)}
        />
        <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
        <ScrollView
          onScroll={scrollRefresh.onScroll}
          scrollEventThrottle={scrollRefresh.scrollEventThrottle}
          contentContainerStyle={[styles.content, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.xl }]}
        >
          <Card style={styles.managerCard}>
            <View style={styles.managerTopRow}>
              <View style={styles.managerTitleBlock}>
                <Text style={styles.managerEyebrow}>Central FIRE</Text>
                <Text style={styles.managerTitle}>
                  {selectedFireEvent?.nome ?? 'Operação FIRE'}
                </Text>
                <Text style={styles.managerSubtitle}>
                  Selecione o exercício para acompanhar squads, estações e status operacional.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  fireExercisesQuery.refetch();
                  fireLiveQuery.refetch();
                }}
                disabled={fireExercisesQuery.isFetching || fireLiveQuery.isFetching}
                style={styles.refreshBtn}
              >
                <MaterialCommunityIcons
                  name="refresh"
                  size={20}
                  color={(fireExercisesQuery.isFetching || fireLiveQuery.isFetching) ? colors.text.muted : colors.text.secondary}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.managerExerciseHeader}>
              <Text style={styles.progressLabel}>Exercício</Text>
              {!!selectedExercise && (
                <View style={[
                  styles.managerStatusBadge,
                  selectedExercise.status === 'ativo'
                    ? styles.managerStatusBadgeActive
                    : selectedExercise.status === 'encerrado'
                      ? styles.managerStatusBadgeClosed
                      : styles.managerStatusBadgeDraft,
                ]}
                >
                  <Text style={styles.managerStatusBadgeText}>
                    {selectedExercise.status === 'ativo' ? 'ATIVO' : selectedExercise.status === 'encerrado' ? 'ENCERRADO' : 'RASCUNHO'}
                  </Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              style={styles.exerciseDropdownTrigger}
              activeOpacity={0.85}
              onPress={() => setExerciseDropdownOpen(true)}
              disabled={filteredExercises.length <= 1}
            >
              <View style={styles.exerciseDropdownTextBlock}>
                <Text style={styles.exerciseDropdownValue}>
                  {selectedExercise?.nome ?? 'Selecionar exercício'}
                </Text>
                <Text style={styles.exerciseDropdownMeta}>
                  {filteredExercises.length > 0
                    ? `${filteredExercises.length} exercício(s) neste evento`
                    : 'Nenhum exercício disponível para este evento'}
                </Text>
              </View>
              <View style={styles.exerciseDropdownRight}>
                {selectedExercise?.status === 'ativo' && (
                  <MaterialCommunityIcons name="lightning-bolt" size={16} color={colors.brand.primary} />
                )}
                {filteredExercises.length > 1 && (
                  <MaterialCommunityIcons name="chevron-down" size={20} color={colors.text.secondary} />
                )}
              </View>
            </TouchableOpacity>
          </Card>

          {!liveData?.exercicio && (
            <Card>
              <Text style={styles.emptyTitle}>Sem exercício selecionado</Text>
              <Text style={styles.emptyText}>Escolha um evento e um exercício FIRE disponível.</Text>
            </Card>
          )}

          {!!liveData?.exercicio && (
            <>
              <Card>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>STATUS</Text>
                  <Text style={styles.progressCount}>{liveData.exercicio.status.toUpperCase()}</Text>
                </View>
                <Text style={styles.infoLabel}>Evento: {liveData.exercicio.evento_nome ?? 'FIRE'}</Text>
              </Card>

              <Card>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>{t('fire.location.active_people')}</Text>
                  <Text style={styles.progressCount}>{liveLocationMarkers.length}</Text>
                </View>
                <LeafletMapView markers={liveLocationMarkers} height={300} emptyLabel={t('fire.location.no_points')} />
                <Text style={[styles.infoLabel, styles.locationMapHint]}>
                  {liveLocationMarkers.length > 0
                    ? t('fire.location.updated_now')
                    : t('fire.location.no_points')}
                </Text>
              </Card>

              {liveData.squads.map((item) => {
                const statusColor = SQUAD_STATUS_COLOR[item.status] ?? colors.text.muted;
                const latestPassage = liveData.passages.find((passage: FirePassage) => passageBelongsToSquad(passage, item.id, item.equipe_id) && !passage.closed_at)
                  ?? liveData.passages.find((passage: FirePassage) => passageBelongsToSquad(passage, item.id, item.equipe_id))
                  ?? null;

                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.9}
                    onPress={() => setManagerView({ mode: 'squad', squadId: item.id })}
                  >
                    <Card style={styles.squadCard}>
                    <View style={styles.squadHeader}>
                      {item.cor ? <View style={[styles.squadDot, { backgroundColor: item.cor }]} /> : null}
                      <Text style={styles.squadName}>{item.nome}</Text>
                      <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
                    </View>
                    <View style={[styles.statusPill, { borderColor: statusColor }]}>
                      <Text style={[styles.statusPillText, { color: statusColor }]}>
                        {SQUAD_STATUS_LABEL[item.status] ?? item.status}
                      </Text>
                    </View>
                    {!!latestPassage?.station_nome && (
                      <Text style={styles.infoLabel}>
                        Última estação: {latestPassage.station_nome}
                      </Text>
                    )}
                    {!!item.leaderName && (
                      <Text style={styles.infoLabel}>Líder: {item.leaderName}</Text>
                    )}
                    {!!item.messengerName && (
                      <Text style={styles.infoLabel}>Mensageiro: {item.messengerName}</Text>
                    )}
                    </Card>
                  </TouchableOpacity>
                );
              })}
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={exerciseDropdownOpen && filteredExercises.length > 1}
          onClose={() => setExerciseDropdownOpen(false)}
          title="Selecionar exercício"
        >
          <ScrollView contentContainerStyle={styles.dropdownList}>
            {filteredExercises.map((item) => {
              const active = item.id === selectedExercicioId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                  onPress={() => {
                    setSelectedExercicioId(item.id);
                    setExerciseDropdownOpen(false);
                  }}
                >
                  <View style={styles.dropdownOptionMain}>
                    <Text style={styles.dropdownOptionName}>{item.nome}</Text>
                    <Text style={styles.dropdownOptionMeta}>
                      {item.status === 'ativo' ? 'Ativo' : item.status === 'encerrado' ? 'Encerrado' : 'Rascunho'}
                    </Text>
                  </View>
                  {active && <MaterialCommunityIcons name="check-circle" size={20} color={colors.brand.primary} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </BottomSheet>
      </View>
    );
  }

  // Adiciona uma foto por vez, sempre da câmera ao vivo (nunca da galeria) --
  // preserva a garantia de que a prova foi tirada na hora/local, mesmo
  // permitindo múltiplas fotos por passagem. Fotos ficam acumuladas
  // localmente em proofPhotos até o envio em lote (submitProofPhotos).
  const addProofPhoto = useCallback(async (stationCode: string) => {
    if (proofMutation.isPending) {
      return;
    }

    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Câmera necessária', 'Permita o acesso à câmera para registrar a foto de comprovação.');
        return;
      }

      const pickerResult = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.back,
        mediaTypes: ['images'],
        quality: 0.7,
        allowsEditing: false,
      });

      if (pickerResult.canceled || !pickerResult.assets?.[0]?.uri) {
        return;
      }

      setProofPhotos((current) => [...current, {
        uri: pickerResult.assets![0].uri,
        name: buildProofFileName(stationCode, current.length),
      }]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao abrir câmera.';
      Alert.alert('Erro', msg);
    }
  }, [proofMutation.isPending]);

  const removeProofPhoto = useCallback((index: number) => {
    setProofPhotos((current) => current.filter((_, i) => i !== index));
  }, []);

  const submitProofPhotos = useCallback(async () => {
    if (proofPhotos.length === 0 || proofMutation.isPending) {
      return;
    }

    try {
      const locationPermission = await Location.requestForegroundPermissionsAsync();
      if (!locationPermission.granted) {
        Alert.alert('Localização necessária', 'Permita o acesso à localização para enviar as fotos de comprovação.');
        return;
      }

      let location: Location.LocationObject;
      try {
        location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
          timeInterval: 10_000,
        });
      } catch {
        Alert.alert('Localização indisponível', 'Não foi possível obter sua localização atual. Verifique o GPS e tente novamente.');
        return;
      }

      proofMutation.mutate({
        photos: proofPhotos,
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao enviar as fotos.';
      Alert.alert('Erro', msg);
    }
  }, [proofPhotos, proofMutation]);

  // Simulador: 1 foto da galeria, enviada direto (sem acumular); GPS cai para
  // 0,0 se indisponível. Só ferramenta de teste, não é o fluxo real.
  const simulateProof = useCallback(async () => {
    if (proofMutation.isPending) {
      return;
    }

    try {
      let lat = 0;
      let lng = 0;
      try {
        await Location.requestForegroundPermissionsAsync();
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      } catch {
        // GPS indisponível no simulador — usa coordenadas neutras
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.5,
      });

      if (pickerResult.canceled || !pickerResult.assets?.[0]?.uri) {
        return;
      }

      proofMutation.mutate({
        photos: [{ uri: pickerResult.assets[0].uri, name: buildProofFileName('sim', 0) }],
        lat,
        lng,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro na simulação de prova.';
      Alert.alert('Simulação', msg);
    }
  }, [proofMutation]);

  const renderFireTabState = (
    iconName: React.ComponentProps<typeof MaterialCommunityIcons>['name'],
    title: string,
    message: string,
    action?: React.ReactNode,
  ) => (
    <View style={styles.flex}>
      <FloatingOperationalHeader title="FIRE" />
      <View style={[styles.center, styles.fireTabState, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.xl }]}>
        <MaterialCommunityIcons name={iconName} size={48} color={colors.text.muted} />
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptyText}>{message}</Text>
        {action}
      </View>
    </View>
  );

  // ── No exercise ───────────────────────────────────────────────────────────

  if (isLoading) {
    return renderFireTabState('fire', 'FIRE', 'Carregando exercício...');
  }

  if (isError || !data?.exercicio) {
    return renderFireTabState(
      'fire-off',
      'Sem exercício ativo',
      'Nenhum exercício FIRE está em andamento no momento.',
      <Button
        label="Tentar novamente"
        variant="secondary"
        onPress={() => queryClient.invalidateQueries({ queryKey: ['fire', 'exercicio'] })}
        style={{ marginTop: spacing.md }}
      />,
    );
  }

  if (!data.squad) {
    return renderFireTabState(
      'account-group-outline',
      'Sem equipe',
      `Você não está associado a nenhuma equipe no exercício "${data.exercicio.nome}". Fale com o coordenador.`,
    );
  }

  const exercicioData = exercicio!;
  const squadData = squad!;

  // ── Result mode ───────────────────────────────────────────────────────────

  if (screenMode.mode === 'result') {
    const { result } = screenMode;
    const isFinished = result.squad_status === 'finalizado';
    const iconName =
      isFinished                           ? 'trophy'                  :
      result.event === 'proof_uploaded'    ? 'file-check-outline'      :
      result.event === 'checkin'           ? 'map-marker-check'        :
      result.event === 'checkin_sem_prova' ? 'map-marker-check'        :
      result.event === 'checkout'          ? 'map-marker-remove-outline' :
      'map-marker-path';
    const iconColor =
      isFinished                           ? '#FFD700'              :
      result.event === 'proof_uploaded'    ? colors.status.active  :
      result.event === 'checkin'           ? colors.status.active  :
      result.event === 'checkin_sem_prova' ? colors.status.active  :
      result.event === 'checkout'          ? colors.status.standby :
      '#4FC3F7';
    const eventLabel =
      isFinished                           ? 'EXERCÍCIO CONCLUÍDO!'  :
      result.event === 'proof_uploaded'    ? 'PROVA ENVIADA'         :
      result.event === 'checkin'           ? 'ENTRADA REGISTRADA'    :
      result.event === 'checkin_sem_prova' ? 'ENTRADA REGISTRADA'    :
      result.event === 'checkout'          ? 'SAÍDA REGISTRADA'      :
      'TRANSFERIDO';

    // After checkout/troca/checkin_sem_prova, show next station so the squad knows where to go
    const showNextStation = !isFinished &&
      (result.event === 'checkout' || result.event === 'troca_estacao' || result.event === 'checkin_sem_prova') &&
      nextStation !== null;

    return (
      <ScrollView
        contentContainerStyle={[styles.resultBox, showNextStation && styles.resultBoxScrollable]}
        keyboardShouldPersistTaps="handled"
      >
        <MaterialCommunityIcons name={iconName as any} size={72} color={iconColor} />
        <Text style={[styles.resultLabel, { color: iconColor }]}>{eventLabel}</Text>
        <Text style={styles.resultStation}>{result.station_nome}</Text>
        {result.elapsed_sec !== null && result.elapsed_sec > 0 && (
          <Text style={styles.resultElapsed}>Tempo: {formatElapsed(result.elapsed_sec)}</Text>
        )}
        {result.gps_distance_m !== null && (
          <Text style={styles.resultGps}>GPS: {result.gps_distance_m.toFixed(0)} m da estação</Text>
        )}
        {!isFinished && (
          <Text style={styles.resultSquadStatus}>{SQUAD_STATUS_LABEL[result.squad_status]}</Text>
        )}
        {result.event === 'checkin' && !isFinished && (
          <Text style={styles.emptyText}>
            Tire a foto da prova para concluir esta estação e liberar a próxima missão.
          </Text>
        )}

        {showNextStation && (
          <View style={styles.resultNextStation}>
            <NextStationMapCard
              station={nextStation!}
              userLat={userLocation?.lat}
              userLng={userLocation?.lng}
            />
          </View>
        )}

        {result.event === 'checkin' && !isFinished && (
          <>
            {proofPhotos.length > 0 && (
              <View style={styles.proofThumbRow}>
                {proofPhotos.map((photo, index) => (
                  <View key={photo.uri} style={styles.proofThumbWrap}>
                    <Image source={{ uri: photo.uri }} style={styles.proofThumb} />
                    <TouchableOpacity
                      style={styles.proofThumbRemove}
                      onPress={() => removeProofPhoto(index)}
                      disabled={proofMutation.isPending}
                    >
                      <MaterialCommunityIcons name="close-circle" size={18} color={colors.status.critical} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            <Button
              label={proofPhotos.length > 0 ? 'TIRAR MAIS UMA FOTO' : 'TIRAR FOTO DA PROVA'}
              variant={proofPhotos.length > 0 ? 'secondary' : 'primary'}
              size="lg"
              fullWidth
              onPress={() => addProofPhoto(result.station_code)}
              onLongPress={simulateProof}
              delayLongPress={5000}
              disabled={proofMutation.isPending}
            />
            {proofPhotos.length > 0 && (
              <Button
                label={proofMutation.isPending ? 'ENVIANDO...' : `ENVIAR ${proofPhotos.length} FOTO${proofPhotos.length > 1 ? 'S' : ''}`}
                variant="primary"
                size="lg"
                fullWidth
                style={{ marginTop: spacing.sm }}
                onPress={submitProofPhotos}
                disabled={proofMutation.isPending}
              />
            )}
          </>
        )}

        {result.event === 'checkin_sem_prova' && !isFinished && (
          <Text style={styles.emptyText}>
            Estação concluída. Siga para a próxima missão.
          </Text>
        )}

        <TouchableOpacity style={styles.resultContinueBtn} onPress={dismissResult} activeOpacity={0.8}>
          <Text style={styles.resultContinueBtnText}>CONTINUAR</Text>
        </TouchableOpacity>
        {result.event !== 'checkin' && (
          <Text style={styles.resultDismiss}>Voltando automaticamente...</Text>
        )}
      </ScrollView>
    );
  }

  // ── Overview mode ─────────────────────────────────────────────────────────

  return (
    <View style={styles.flex}>
      <FloatingOperationalHeader title="FIRE" />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[styles.content, { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.xl }]}
      >
        {renderSquadOverviewContent({
          exercicioData,
          squadData,
          stationsData: stations,
          membersData: members,
          passagesData: passages,
          openPassageData: open_passage,
          nextStationData: nextStation,
          onRefresh: () => refetch(),
          refreshing: isFetching,
        })}
      </ScrollView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.md },

  center: {
    flex: 1, backgroundColor: colors.background.primary,
    alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, gap: spacing.md,
  },
  fireTabState: {
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary, textAlign: 'center' },
  emptyText:  { fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20 },
  fireOverviewHeaderCard: {
    gap: spacing.sm,
  },
  managerCard: {
    gap: spacing.md,
    borderColor: 'rgba(200,16,46,0.18)',
    backgroundColor: '#18233F',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  managerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  managerTitleBlock: { flex: 1, gap: 4 },
  managerEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.brand.primary,
  },
  managerTitle: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    color: colors.text.primary,
  },
  managerSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    maxWidth: '92%',
  },
  managerExerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  managerStatusBadge: {
    minHeight: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  managerStatusBadgeActive: {
    backgroundColor: 'rgba(200,16,46,0.16)',
    borderColor: 'rgba(200,16,46,0.38)',
  },
  managerStatusBadgeClosed: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.12)',
  },
  managerStatusBadgeDraft: {
    backgroundColor: 'rgba(245,166,35,0.14)',
    borderColor: 'rgba(245,166,35,0.28)',
  },
  managerStatusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: colors.text.primary,
  },
  exerciseDropdownTrigger: {
    minHeight: 72,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(12,18,34,0.32)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  exerciseDropdownTextBlock: { flex: 1, gap: 4 },
  exerciseDropdownValue: { color: colors.text.primary, fontSize: 18, fontWeight: '800', lineHeight: 22 },
  exerciseDropdownMeta: { color: colors.text.secondary, fontSize: 12, lineHeight: 16 },
  exerciseDropdownRight: {
    minWidth: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dropdownList: { gap: spacing.sm, paddingBottom: spacing.lg },
  dropdownOption: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  dropdownOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  dropdownOptionMain: { flex: 1, gap: 4 },
  dropdownOptionName: { color: colors.text.primary, fontSize: 15, fontWeight: '600' },
  dropdownOptionMeta: { color: colors.text.secondary, fontSize: 12 },

  // Squad card
  squadCard:    { gap: spacing.sm },
  squadHeader:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  squadDot:     { width: 14, height: 14, borderRadius: 7 },
  squadName:    { fontSize: 18, fontWeight: '700', color: colors.text.primary, flex: 1 },
  statusPill:   { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, paddingHorizontal: spacing.md, paddingVertical: 3 },
  statusPillText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  currentStationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  currentStationLabel: { fontSize: 13, color: colors.status.standby },
  nextStationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  nextStationLabel: { fontSize: 13, color: colors.brand.primary, fontWeight: '600' },
  infoLabel: { fontSize: 13, color: colors.text.secondary, fontWeight: '600' },
  locationMapHint: { marginTop: spacing.sm },
  messengerCard: { gap: spacing.sm },
  messengerTitle: { fontSize: 13, fontWeight: '700', color: colors.text.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  messengerOptions: { gap: spacing.sm },
  messengerOption: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.surface,
  },
  messengerOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(226,59,67,0.10)',
  },
  proofCard: { gap: spacing.md, borderColor: 'rgba(200,16,46,0.22)' },
  proofHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  proofTitle: { fontSize: 16, fontWeight: '800', color: colors.text.primary },
  messengerOptionName: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  messengerOptionNameActive: { color: colors.brand.primary },
  messengerOptionRole: { fontSize: 12, color: colors.text.muted, marginTop: 2 },

  // Progress
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  progressLabel:  { fontSize: 11, fontWeight: '700', color: colors.text.muted, letterSpacing: 1.2, textTransform: 'uppercase' },
  progressCount:  { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  progressTrack:  { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  progressFill:   { height: '100%', backgroundColor: colors.status.active, borderRadius: 3 },

  refreshBtn: { padding: spacing.xs },

  // Finished
  finishedBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm, padding: spacing.lg,
    backgroundColor: 'rgba(255,215,0,0.08)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,215,0,0.25)',
  },
  finishedText: { fontSize: 18, fontWeight: '800', color: '#FFD700' },

  // Proof photos (accumulated locally before batch upload)
  proofThumbRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  proofThumbWrap: { position: 'relative' },
  proofThumb: { width: 64, height: 64, borderRadius: 8, backgroundColor: colors.background.elevated },
  proofThumbRemove: {
    position: 'absolute', top: -6, right: -6,
    backgroundColor: colors.background.surface, borderRadius: 10,
  },
  notificationsList: { gap: spacing.sm },
  fireNotificationItem: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.background.surface,
    gap: spacing.xs,
  },
  fireNotificationItemUnread: { borderColor: colors.brand.primary },
  fireNotificationTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fireNotificationTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  fireNotificationStatus: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  fireNotificationBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },

  // Result
  resultBox: {
    flex: 1, backgroundColor: colors.background.primary,
    alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, gap: spacing.md,
  },
  resultBoxScrollable: { justifyContent: 'flex-start', paddingTop: spacing.xl * 2 },
  resultLabel:      { fontSize: 22, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  resultStation:    { fontSize: 18, fontWeight: '700', color: colors.text.primary, textAlign: 'center' },
  resultElapsed:    { fontSize: 15, color: colors.text.secondary },
  resultGps:        { fontSize: 13, color: colors.text.muted },
  resultSquadStatus:{ fontSize: 14, color: colors.text.secondary, fontStyle: 'italic' },
  resultNextStation: { width: '100%', marginTop: spacing.lg },
  resultContinueBtn: {
    marginTop: spacing.lg,
    width: '100%',
    backgroundColor: colors.brand.primary,
    borderRadius: 14,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  resultContinueBtnText: { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  resultDismiss:    { fontSize: 12, color: colors.text.muted, marginTop: spacing.sm },
});
