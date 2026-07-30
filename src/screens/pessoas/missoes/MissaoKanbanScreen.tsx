import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { colors } from '@/theme/colors';
import { useActiveEvento } from '@/hooks/useActiveEvento';
import { useNetworkStore } from '@/store/network.store';
import { meService, MissionManagementState } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { missoesStyles as styles } from './missoes.styles';
import { formatMissionDate } from './missoes.utils';

type ColumnStatus = 'ATIVA' | 'EM_EXECUCAO' | 'CONCLUIDA' | 'CANCELADA';
type KanbanMissao = MissionManagementState['missoes'][number];

const COLUMN_ORDER: ColumnStatus[] = ['ATIVA', 'EM_EXECUCAO', 'CONCLUIDA', 'CANCELADA'];

const COLUMN_LABEL_KEYS: Record<ColumnStatus, string> = {
  ATIVA: 'missoes.kanban.column_abertas',
  EM_EXECUCAO: 'missoes.kanban.column_em_andamento',
  CONCLUIDA: 'missoes.kanban.column_concluidas',
  CANCELADA: 'missoes.kanban.column_canceladas',
};

export function MissaoKanbanScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { eventoAtivo } = useActiveEvento();
  const isOffline = useNetworkStore((state) => state.isOffline);

  const [selectedEquipeId, setSelectedEquipeId] = React.useState<number | null>(null);
  const [teamDropdownOpen, setTeamDropdownOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [cancelTarget, setCancelTarget] = React.useState<KanbanMissao | null>(null);
  const [cancelMotivo, setCancelMotivo] = React.useState('');
  const [cancelValidationError, setCancelValidationError] = React.useState(false);
  const [detailTarget, setDetailTarget] = React.useState<KanbanMissao | null>(null);

  const managementQuery = useQuery<MissionManagementState>({
    queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id, selectedEquipeId],
    queryFn: () => meService.gestaoMissoes(eventoAtivo?.id, selectedEquipeId ?? undefined),
    enabled: !!eventoAtivo?.id,
    staleTime: 15_000,
  });

  // A missão sempre pertence a uma única equipe selecionada nesta API (não há
  // modo "todas as equipes" em gestaoMissoes) -- mesmo padrão de sincronização
  // usado em MissoesScreen.tsx para selectedManagerEquipeId.
  React.useEffect(() => {
    if (!managementQuery.data?.selected_equipe_id) {
      return;
    }

    setSelectedEquipeId((current) => current ?? managementQuery.data!.selected_equipe_id ?? null);
  }, [managementQuery.data?.selected_equipe_id]);

  const managementAction = useMutation({
    mutationFn: (payload: Record<string, unknown>) => meService.acaoGestaoMissoes(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.manage.action_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const data = managementQuery.data;
  const missoes = data?.missoes ?? [];
  const searchLower = search.trim().toLowerCase();
  const filteredMissoes = searchLower
    ? missoes.filter((m) => m.titulo.toLowerCase().includes(searchLower) || m.equipe_nome.toLowerCase().includes(searchLower))
    : missoes;

  const columns = COLUMN_ORDER.map((status) => ({
    status,
    missoes: filteredMissoes.filter((m) => m.status === status),
  }));

  const runAction = (action: string, missao: KanbanMissao, extra?: Record<string, unknown>) => {
    if (isOffline) {
      Alert.alert(t('missoes.offline.title'), t('missoes.offline.body'));
      return;
    }

    managementAction.mutate({
      action,
      evento_id: eventoAtivo?.id,
      // Envia a equipe de origem real da própria missão, não o filtro
      // selecionado na tela -- uma missão do pool público pode aparecer sob a
      // equipe que a ajuda (origem_equipe_id) mesmo pertencendo a outra.
      equipe_id: missao.equipe_id ?? 0,
      missao_id: missao.id,
      ...extra,
    });
  };

  const openCancelModal = (missao: KanbanMissao) => {
    setCancelTarget(missao);
    setCancelMotivo('');
    setCancelValidationError(false);
  };

  const closeCancelModal = () => {
    setCancelTarget(null);
    setCancelMotivo('');
    setCancelValidationError(false);
  };

  const confirmCancel = () => {
    if (!cancelTarget) return;
    const motivoTrimmed = cancelMotivo.trim();
    if (!motivoTrimmed) {
      setCancelValidationError(true);
      return;
    }

    runAction('cancelar_missao', cancelTarget, { motivo: motivoTrimmed });
    closeCancelModal();
  };

  if (!eventoAtivo) {
    return (
      <View style={styles.detailCenteredState}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <View style={styles.kanbanContainer}>
      <View style={styles.kanbanFiltersBar}>
        <Input
          placeholder={t('missoes.kanban.search_placeholder')}
          value={search}
          onChangeText={setSearch}
          containerStyle={styles.kanbanSearchInput}
        />
        {!!data?.equipes.length && (
          <TouchableOpacity
            style={styles.kanbanTeamTrigger}
            activeOpacity={0.8}
            onPress={() => setTeamDropdownOpen((open) => !open)}
          >
            <Text style={styles.kanbanTeamTriggerText} numberOfLines={1}>
              {data.equipes.find((equipe) => equipe.id === selectedEquipeId)?.nome ?? t('missoes.manage.select_team')}
            </Text>
            <MaterialCommunityIcons name={teamDropdownOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.text.secondary} />
          </TouchableOpacity>
        )}
      </View>

      {teamDropdownOpen && !!data?.equipes.length && (
        <Card style={styles.joinCard}>
          {data.equipes.map((equipe) => (
            <TouchableOpacity
              key={equipe.id}
              onPress={() => {
                setSelectedEquipeId(equipe.id);
                setTeamDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownTriggerText}>{equipe.nome}</Text>
            </TouchableOpacity>
          ))}
        </Card>
      )}

      {managementQuery.isLoading ? (
        <View style={styles.detailCenteredState}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
        </View>
      ) : (
        <ScrollView
          horizontal
          style={styles.kanbanBoard}
          contentContainerStyle={styles.kanbanBoardContent}
          showsHorizontalScrollIndicator={false}
        >
          {columns.map((column) => (
            <View key={column.status} style={styles.kanbanColumn}>
              <View style={styles.kanbanColumnHeader}>
                <Text style={styles.kanbanColumnTitle}>{t(COLUMN_LABEL_KEYS[column.status])}</Text>
                <Text style={styles.kanbanColumnCount}>{column.missoes.length}</Text>
              </View>
              <ScrollView style={styles.kanbanColumnScroll} contentContainerStyle={styles.kanbanColumnList}>
                {column.missoes.length === 0 ? (
                  <View style={styles.kanbanColumnEmpty}>
                    <Text style={styles.kanbanColumnEmptyText}>{t('missoes.kanban.column_empty')}</Text>
                  </View>
                ) : (
                  column.missoes.map((missao) => (
                    <Card key={missao.id} style={styles.kanbanCard}>
                      <Text style={styles.kanbanCardTitle}>{missao.titulo}</Text>
                      <Text style={styles.kanbanCardMeta}>{missao.equipe_nome}</Text>
                      {!!missao.prazo_at && (
                        <Text style={styles.kanbanCardMeta}>
                          {t('missoes.card.deadline_label', { date: formatMissionDate(missao.prazo_at) })}
                        </Text>
                      )}
                      <View style={[
                        styles.detailPriorityChip,
                        missao.prioridade === 'urgente'
                          ? styles.detailPriorityChipUrgente
                          : missao.prioridade === 'importante'
                            ? styles.detailPriorityChipImportante
                            : styles.detailPriorityChipNormal,
                      ]}>
                        <Text style={styles.detailPriorityChipText}>{t(`missoes.detail.prioridade_${missao.prioridade}`)}</Text>
                      </View>

                      <View style={styles.kanbanCardActions}>
                        <Button
                          label={t('missoes.kanban.details_cta')}
                          variant="secondary"
                          size="sm"
                          style={styles.kanbanCardActionButton}
                          onPress={() => setDetailTarget(missao)}
                        />
                        {/* A missão do pool pode aparecer sob a equipe de origem mesmo
                            sendo executada por outra (origem_equipe_id != equipe_id) --
                            nesse caso o coordenador da equipe de origem não tem
                            permissão de gestão sobre ela e a ação sempre falharia
                            com 403 no backend. Esconder em vez de oferecer um botão
                            que nunca funciona. */}
                        {missao.equipe_id === selectedEquipeId && column.status === 'EM_EXECUCAO' && missao.tipo_conclusao === 'QUALQUER' && (
                          <Button
                            label={t('missoes.kanban.concluir_cta')}
                            variant="primary"
                            size="sm"
                            style={styles.kanbanCardActionButton}
                            loading={managementAction.isPending}
                            disabled={managementAction.isPending}
                            onPress={() => runAction('concluir_missao', missao)}
                          />
                        )}
                        {missao.equipe_id === selectedEquipeId && column.status === 'CONCLUIDA' && (
                          <Button
                            label={t('missoes.kanban.reabrir_cta')}
                            variant="secondary"
                            size="sm"
                            style={styles.kanbanCardActionButton}
                            loading={managementAction.isPending}
                            disabled={managementAction.isPending}
                            onPress={() => runAction('reativar_missao', missao)}
                          />
                        )}
                        {missao.equipe_id === selectedEquipeId && (column.status === 'ATIVA' || column.status === 'EM_EXECUCAO') && (
                          <Button
                            label={t('missoes.kanban.cancelar_cta')}
                            variant="danger"
                            size="sm"
                            style={styles.kanbanCardActionButton}
                            disabled={managementAction.isPending}
                            onPress={() => openCancelModal(missao)}
                          />
                        )}
                      </View>
                    </Card>
                  ))
                )}
              </ScrollView>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={!!cancelTarget} transparent animationType="slide" onRequestClose={closeCancelModal}>
        <Pressable style={styles.dtpOverlay} onPress={closeCancelModal}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.kanban.cancel_modal_title')}</Text>
              <TouchableOpacity onPress={closeCancelModal} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.summaryBody}>{t('missoes.kanban.cancel_modal_body')}</Text>
            <Input
              placeholder={t('missoes.kanban.cancel_modal_placeholder')}
              value={cancelMotivo}
              onChangeText={(value) => {
                setCancelMotivo(value);
                if (value.trim()) setCancelValidationError(false);
              }}
              multiline
              numberOfLines={4}
              containerStyle={styles.noteInput}
              error={cancelValidationError ? t('missoes.kanban.cancel_motivo_required') : undefined}
            />
            <Button
              label={t('missoes.kanban.cancel_modal_confirm_cta')}
              variant="secondary"
              onPress={confirmCancel}
              disabled={isOffline}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={!!detailTarget} transparent animationType="slide" onRequestClose={() => setDetailTarget(null)}>
        <Pressable style={styles.dtpOverlay} onPress={() => setDetailTarget(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{detailTarget?.titulo}</Text>
              <TouchableOpacity onPress={() => setDetailTarget(null)} style={styles.dtpClose}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            {!!detailTarget?.descricao && <Text style={styles.summaryBody}>{detailTarget.descricao}</Text>}
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_inicio')}</Text>
            <Text style={styles.detailMetaValue}>{detailTarget?.inicio_at ? formatMissionDate(detailTarget.inicio_at) : '—'}</Text>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_fim')}</Text>
            <Text style={styles.detailMetaValue}>{detailTarget?.prazo_at ? formatMissionDate(detailTarget.prazo_at) : '—'}</Text>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_inscritos')}</Text>
            <Text style={styles.detailMetaValue}>{detailTarget?.membros.length ?? 0}</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
