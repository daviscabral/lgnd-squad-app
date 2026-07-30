import React from 'react';
import { View, Text, TouchableOpacity, Modal, Pressable, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AlocacoesResponse, Missao, MissaoGrupoLista } from '@/services/me.service';
import { usePersistedState } from '@/hooks/usePersistedState';
import type { MissoesStackParamList } from '@/navigation/MissoesNavigator';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { MissaoCard } from './MissaoCard';

interface MissionMutationLike {
  isPending: boolean;
  mutate: (missaoId: number) => void;
}

interface DesistirMutationLike {
  isPending: boolean;
  mutate: (vars: { missaoId: number; motivo: string }) => void;
}

const GROUP_ORDER: Array<{ key: MissaoGrupoLista; titleKey: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }> = [
  { key: 'disponivel', titleKey: 'missoes.groups.available', icon: 'hand-pointing-right' },
  { key: 'minha_ativa', titleKey: 'missoes.groups.mine_active', icon: 'clipboard-list-outline' },
  { key: 'aguardando_outros', titleKey: 'missoes.groups.waiting_others', icon: 'clock-outline' },
  { key: 'concluida', titleKey: 'missoes.groups.completed', icon: 'check-circle-outline' },
];

export function TasksPanel({
  isOperationalEventActive,
  missoesData,
  urgentMissionCount,
  overdueMissionCount,
  criticalMissionCount,
  currentUserId,
  timelineNow,
  isOffline,
  eventoId,
  toggleMissionStatus,
  assumirMissao,
  assumirTarefaPublica,
  iniciarMissao,
  finalizarMissao,
  desistirMissao,
  showOfflineReadOnlyAlert,
  visibleCompletedCount,
  onSeeMoreCompleted,
  hasEventoAtivo,
  data,
}: {
  isOperationalEventActive: boolean;
  missoesData: Missao[];
  urgentMissionCount: number;
  overdueMissionCount: number;
  criticalMissionCount: number;
  currentUserId: number;
  timelineNow: number;
  isOffline: boolean;
  eventoId: number | undefined;
  toggleMissionStatus: MissionMutationLike;
  assumirMissao: MissionMutationLike;
  assumirTarefaPublica: MissionMutationLike;
  iniciarMissao: MissionMutationLike;
  finalizarMissao: MissionMutationLike;
  desistirMissao: DesistirMutationLike;
  showOfflineReadOnlyAlert: () => void;
  visibleCompletedCount: number;
  onSeeMoreCompleted: () => void;
  hasEventoAtivo: boolean;
  data: AlocacoesResponse | null | undefined;
}) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MissoesStackParamList>>();
  const [desistirTarget, setDesistirTarget] = React.useState<Missao | null>(null);
  const [desistirMotivo, setDesistirMotivo] = React.useState('');
  const [desistirValidationError, setDesistirValidationError] = React.useState(false);
  const [viewMode, setViewMode] = usePersistedState<'list' | 'kanban'>('ui:tasks-view-mode', 'kanban');

  if (!isOperationalEventActive) {
    return null;
  }

  if (missoesData.length === 0) {
    if (hasEventoAtivo && data && data.alocacoes.length > 0) {
      return (
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('missoes.tasks.no_active_missions_title')}</Text>
          <Text style={styles.summaryBody}>
            {t('missoes.tasks.no_active_missions_body')}
          </Text>
        </Card>
      );
    }

    return null;
  }

  const anyMutationPending = toggleMissionStatus.isPending
    || assumirMissao.isPending
    || assumirTarefaPublica.isPending
    || iniciarMissao.isPending
    || finalizarMissao.isPending
    || desistirMissao.isPending;

  const closeDesistirModal = () => {
    setDesistirTarget(null);
    setDesistirMotivo('');
    setDesistirValidationError(false);
  };

  const confirmDesistir = () => {
    if (!desistirTarget) return;
    if (!desistirMotivo.trim()) {
      setDesistirValidationError(true);
      return;
    }
    desistirMissao.mutate({ missaoId: desistirTarget.id, motivo: desistirMotivo.trim() });
    closeDesistirModal();
  };

  const renderMissaoCard = (m: Missao, alwaysExpanded?: boolean) => (
    <MissaoCard
      key={m.id}
      alwaysExpanded={alwaysExpanded}
      missao={m}
      currentUserId={currentUserId}
      timelineNow={timelineNow}
      disabled={isOffline || anyMutationPending}
      onToggle={() => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        toggleMissionStatus.mutate(m.id);
      }}
      onAssumirTarefa={() => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        assumirMissao.mutate(m.id);
      }}
      onAssumirPublica={!eventoId ? undefined : () => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        assumirTarefaPublica.mutate(m.id);
      }}
      onIniciar={() => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        iniciarMissao.mutate(m.id);
      }}
      onFinalizar={() => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        finalizarMissao.mutate(m.id);
      }}
      onDesistir={() => {
        if (isOffline) {
          showOfflineReadOnlyAlert();
          return;
        }
        setDesistirTarget(m);
        setDesistirMotivo('');
        setDesistirValidationError(false);
      }}
      onViewDetails={() => navigation.navigate('MissaoDetail', { missaoId: m.id })}
    />
  );

  // grupo_lista is typed as always-populated, but a mission cached offline
  // before this field existed could still lack it at runtime — fall back to
  // "minha_ativa" instead of silently dropping the mission from the screen.
  const knownGroupKeys = new Set(GROUP_ORDER.map((group) => group.key));
  const resolveGroupKey = (missao: Missao): MissaoGrupoLista => (
    knownGroupKeys.has(missao.grupo_lista) ? missao.grupo_lista : 'minha_ativa'
  );
  const groupedMissions = GROUP_ORDER.map((group) => ({
    ...group,
    missions: missoesData.filter((m) => resolveGroupKey(m) === group.key),
  }));

  return (
    <>
      {urgentMissionCount > 0 && (
        <Card style={styles.urgentSummaryCard}>
          <View style={styles.urgentSummaryHeader}>
            <MaterialCommunityIcons name="alarm-light-outline" size={18} color={colors.status.critical} />
            <Text style={styles.urgentSummaryTitle}>{t('missoes.tasks.priority_title')}</Text>
          </View>
          <Text style={styles.urgentSummaryBody}>
            {overdueMissionCount > 0
              ? t('missoes.tasks.priority_overdue_body', { count: overdueMissionCount })
              : t('missoes.tasks.priority_critical_body', { count: criticalMissionCount })}
          </Text>
        </Card>
      )}

      <View style={styles.detailTabsRow}>
        <TouchableOpacity
          style={[styles.detailTabChip, viewMode === 'list' && styles.detailTabChipActive]}
          onPress={() => setViewMode('list')}
        >
          <Text style={[styles.detailTabChipText, viewMode === 'list' && styles.detailTabChipTextActive]}>
            {t('missoes.tasks.view_toggle_list')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.detailTabChip, viewMode === 'kanban' && styles.detailTabChipActive]}
          onPress={() => setViewMode('kanban')}
        >
          <Text style={[styles.detailTabChipText, viewMode === 'kanban' && styles.detailTabChipTextActive]}>
            {t('missoes.tasks.view_toggle_kanban')}
          </Text>
        </TouchableOpacity>
      </View>

      {viewMode === 'list' ? (
        groupedMissions.map((group) => {
          if (group.missions.length === 0) {
            return null;
          }

          const isCompletedGroup = group.key === 'concluida';
          const visibleMissions = isCompletedGroup ? group.missions.slice(0, visibleCompletedCount) : group.missions;
          const hiddenCount = group.missions.length - visibleMissions.length;

          return (
            <React.Fragment key={group.key}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name={group.icon} size={14} color={colors.text.muted} />
                <Text style={styles.sectionTitle}>{t(group.titleKey)} ({group.missions.length})</Text>
              </View>
              {visibleMissions.map((m) => renderMissaoCard(m))}
              {isCompletedGroup && hiddenCount > 0 && (
                <TouchableOpacity
                  style={styles.seeMoreButton}
                  activeOpacity={0.8}
                  onPress={onSeeMoreCompleted}
                >
                  <Text style={styles.seeMoreButtonText}>
                    {t('missoes.tasks.see_more_completed', { count: hiddenCount })}
                  </Text>
                </TouchableOpacity>
              )}
            </React.Fragment>
          );
        })
      ) : (
        <ScrollView
          horizontal
          style={[styles.kanbanBoard, styles.tasksKanbanBoardHeight]}
          contentContainerStyle={styles.kanbanBoardContent}
          showsHorizontalScrollIndicator={false}
        >
          {groupedMissions.map((group) => (
            <View key={group.key} style={[styles.kanbanColumn, styles.tasksKanbanColumnWidth]}>
              <View style={styles.kanbanColumnHeader}>
                <Text style={styles.kanbanColumnTitle}>{t(group.titleKey)}</Text>
                <Text style={styles.kanbanColumnCount}>{group.missions.length}</Text>
              </View>
              <ScrollView style={styles.kanbanColumnScroll} contentContainerStyle={styles.kanbanColumnList}>
                {group.missions.length === 0 ? (
                  <View style={styles.kanbanColumnEmpty}>
                    <Text style={styles.kanbanColumnEmptyText}>{t('missoes.kanban.column_empty')}</Text>
                  </View>
                ) : (
                  group.missions.map((m) => renderMissaoCard(m, true))
                )}
              </ScrollView>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal
        visible={!!desistirTarget}
        transparent
        animationType="slide"
        onRequestClose={closeDesistirModal}
      >
        <Pressable style={styles.dtpOverlay} onPress={closeDesistirModal}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.tasks.desistir_modal_title')}</Text>
              <TouchableOpacity onPress={closeDesistirModal} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.summaryBody}>{t('missoes.tasks.desistir_modal_body')}</Text>
            <Input
              placeholder={t('missoes.tasks.desistir_modal_placeholder')}
              value={desistirMotivo}
              onChangeText={(value) => {
                setDesistirMotivo(value);
                if (value.trim()) setDesistirValidationError(false);
              }}
              multiline
              numberOfLines={4}
              containerStyle={styles.noteInput}
              error={desistirValidationError ? t('missoes.tasks.desistir_motivo_required') : undefined}
            />
            <Button
              label={t('missoes.tasks.desistir_modal_confirm_cta')}
              variant="secondary"
              onPress={confirmDesistir}
              disabled={isOffline}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
