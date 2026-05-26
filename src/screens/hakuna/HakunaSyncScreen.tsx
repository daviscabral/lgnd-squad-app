import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useHakunaStore } from '@/store/hakuna.store';
import { useNetworkStore } from '@/store/network.store';
import { canAccessHakunaMedical, useAuthStore } from '@/store/auth.store';
import { type Evento } from '@/store/evento.store';
import { EventSelector } from '@/components/ui/EventSelector';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { getDb, getAllEventos, type LocalEvento } from '@/db/hakunaDb';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaSync'>;

const TODOS_OPTION: Evento = {
  id: 0,
  nome: 'Todos os prontuários',
  fase: 'em_andamento',
};

function toSelectorEvento(ev: LocalEvento): Evento {
  return {
    id: ev.id,
    nome: ev.nome,
    fase: (ev.fase ?? 'em_andamento') as Evento['fase'],
  };
}

export function HakunaSyncScreen({ navigation }: Props) {
  const user = useAuthStore((state) => state.user);
  const hasHakunaMedical = canAccessHakunaMedical(user);
  const insets = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const {
    syncState,
    syncError,
    lastSyncAt,
    prontuariosCount,
    pendingCount,
    selectedEventoId,
    setSelectedEvento,
    refreshCounts,
    download,
    uploadPending,
  } = useHakunaStore();

  const [localEventos, setLocalEventos] = useState<LocalEvento[]>([]);

  useEffect(() => {
    refreshCounts();
    loadEventos();
  }, []);

  async function loadEventos() {
    const db = await getDb();
    setLocalEventos(await getAllEventos(db));
  }

  const selectorEvents = useMemo<Evento[]>(
    () => [TODOS_OPTION, ...localEventos.map(toSelectorEvento)],
    [localEventos],
  );

  async function handleDownload() {
    if (isOffline) {
      Alert.alert(
        'Sem internet',
        'O módulo Hakuna continua funcionando offline para consulta e registro local. A baixa da base depende de conexão.',
      );
      return;
    }
    await download(0, selectedEventoId);
    await loadEventos();
  }

  async function handleUpload() {
    if (isOffline) {
      Alert.alert(
        'Sem internet',
        'Os atendimentos continuam sendo salvos localmente. Envie as pendências quando a conexão voltar.',
      );
      return;
    }
    const result = await uploadPending();
    if (syncState !== 'error') {
      Alert.alert(
        'Sincronização concluída',
        `${result.saved} atendimento(s) enviado(s).${result.skipped > 0 ? `\n${result.skipped} já existia(m).` : ''}`,
      );
    }
  }

  const isLoading = syncState === 'downloading' || syncState === 'uploading';
  const lastSyncLabel = lastSyncAt
    ? new Date(lastSyncAt).toLocaleString('pt-BR')
    : 'Nunca';

  return (
    <View style={styles.screen}>
      <FloatingOperationalHeader title="Hakuna" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: headerOffset,
            paddingBottom: insets.bottom + spacing.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >

      {isOffline && (
        <View style={styles.offlineInfoBox}>
          <MaterialCommunityIcons name="database-arrow-down-outline" size={18} color={colors.brand.accent} />
          <Text style={styles.offlineInfoText}>
            Modo offline ativo. Prontuários e atendimentos locais continuam disponíveis; apenas baixar a base e enviar pendências dependem de internet.
          </Text>
        </View>
      )}

      {hasHakunaMedical ? (
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{prontuariosCount}</Text>
            <Text style={styles.statLabel}>Prontuários</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, pendingCount > 0 && styles.pendingNumber]}>
              {pendingCount}
            </Text>
            <Text style={styles.statLabel}>Pendentes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statSmall}>{lastSyncLabel}</Text>
            <Text style={styles.statLabel}>Última sync</Text>
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          <View style={styles.infoCard}>
            <MaterialCommunityIcons name="file-check-outline" size={18} color={colors.brand.accent} />
            <Text style={styles.infoCardText}>
              Seu acesso está limitado à validação de documentos FIRE. Prontuários, pulseiras e sincronização médica ficam ocultos neste perfil.
            </Text>
          </View>
        </View>
      )}

      {syncError && (
        <View style={styles.errorBox}>
          <MaterialCommunityIcons name="alert-circle" size={16} color={colors.status.critical} />
          <Text style={styles.errorText}>{syncError}</Text>
        </View>
      )}

      {/* Filtro de missão FIRE */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Filtrar por missão (opcional)</Text>
        <EventSelector
          events={selectorEvents}
          selectedEventId={selectedEventoId}
          onSelect={(ev) => setSelectedEvento(ev.id)}
          title="Missão FIRE"
        />
      </View>

      {/* Actions */}
      {hasHakunaMedical ? (
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryButton, isLoading && styles.disabledButton]}
            onPress={handleDownload}
            disabled={isLoading}
          >
            {syncState === 'downloading' ? (
              <ActivityIndicator color={colors.text.primary} size="small" />
            ) : (
              <MaterialCommunityIcons name="download" size={20} color={colors.text.primary} />
            )}
            <Text style={styles.actionButtonText}>
              {syncState === 'downloading' ? 'Baixando...' : 'Baixar base de dados'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.secondaryButton,
              (isLoading || pendingCount === 0) && styles.disabledButton,
            ]}
            onPress={handleUpload}
            disabled={isLoading || pendingCount === 0}
          >
            {syncState === 'uploading' ? (
              <ActivityIndicator color={colors.text.primary} size="small" />
            ) : (
              <MaterialCommunityIcons name="upload" size={20} color={colors.text.primary} />
            )}
            <Text style={styles.actionButtonText}>
              {syncState === 'uploading'
                ? 'Enviando...'
                : `Enviar atendimentos (${pendingCount})`}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Navigation shortcuts */}
      {hasHakunaMedical && prontuariosCount > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acesso rápido</Text>
          <TouchableOpacity
            style={styles.navCard}
            onPress={() => navigation.navigate('HakunaDocumentos')}
          >
            <MaterialCommunityIcons name="file-check-outline" size={22} color={colors.brand.accent} />
            <View style={styles.navCardText}>
              <Text style={styles.navCardTitle}>Validação FIRE</Text>
              <Text style={styles.navCardSub}>Revise documentos enviados no app</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.muted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navCard}
            onPress={() => navigation.navigate('HakunaList')}
          >
            <MaterialCommunityIcons name="format-list-bulleted" size={22} color={colors.brand.accent} />
            <View style={styles.navCardText}>
              <Text style={styles.navCardTitle}>Lista de prontuários</Text>
              <Text style={styles.navCardSub}>Pesquise por nome ou CPF</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.muted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navCard}
            onPress={() => navigation.navigate('HakunaScan')}
          >
            <MaterialCommunityIcons name="qrcode-scan" size={22} color={colors.brand.accent} />
            <View style={styles.navCardText}>
              <Text style={styles.navCardTitle}>Escanear pulseira QR</Text>
              <Text style={styles.navCardSub}>Identifique o paciente pela pulseira</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.muted} />
          </TouchableOpacity>
        </View>
      )}
      {(!hasHakunaMedical || prontuariosCount === 0) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acesso rápido</Text>
          <TouchableOpacity
            style={styles.navCard}
            onPress={() => navigation.navigate('HakunaDocumentos')}
          >
            <MaterialCommunityIcons name="file-check-outline" size={22} color={colors.brand.accent} />
            <View style={styles.navCardText}>
              <Text style={styles.navCardTitle}>Validação FIRE</Text>
              <Text style={styles.navCardSub}>Revise documentos enviados no app</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.muted} />
          </TouchableOpacity>
        </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.primary },
  container: { flex: 1 },
  content: { padding: spacing.md },

  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    padding: spacing.md,
    alignItems: 'center',
  },
  statNumber: { fontSize: 28, fontWeight: '700', color: colors.text.primary },
  pendingNumber: { color: colors.brand.accent },
  statSmall: { fontSize: 11, fontWeight: '600', color: colors.text.primary, textAlign: 'center' },
  statLabel: { fontSize: 11, color: colors.text.secondary, marginTop: 2 },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(255,68,68,0.1)',
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: { flex: 1, fontSize: 13, color: colors.status.critical },

  offlineInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  offlineInfoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  infoCardText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },

  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: 12,
    color: colors.text.secondary,
    fontWeight: '600',
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 10,
    marginBottom: spacing.sm,
  },
  primaryButton: { backgroundColor: colors.brand.primary },
  secondaryButton: { backgroundColor: colors.background.elevated },
  disabledButton: { opacity: 0.4 },
  actionButtonText: { fontSize: 15, fontWeight: '600', color: colors.text.primary },

  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  navCardText: { flex: 1 },
  navCardTitle: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  navCardSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
});
