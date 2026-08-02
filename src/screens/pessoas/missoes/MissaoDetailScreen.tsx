import React from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { useAuthStore } from '@/store/auth.store';
import { useNetworkStore } from '@/store/network.store';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { meService } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { MissoesStackParamList } from '@/navigation/MissoesNavigator';
import { missoesStyles as styles } from './missoes.styles';
import { parseMissionDate, formatMissionDate, resolveUploadUrl } from './missoes.utils';

type Props = NativeStackScreenProps<MissoesStackParamList, 'MissaoDetail'>;
type DetailTab = 'inscritos' | 'checklist' | 'fotos';

export function MissaoDetailScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { missaoId, managementMode } = route.params;
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const currentUserId = currentUser?.id ?? 0;
  const isOffline = useNetworkStore((state) => state.isOffline);

  const { eventoAtivo, missoes, missoesQuery } = useOperationalContext({ withMissions: true });
  const missaoParticipante = missoes.find((m) => m.id === missaoId);

  // Coordenador abrindo pelo kanban de gestão uma missão da qual não é
  // participante pessoal -- não aparece no feed acima (que só lista o que o
  // usuário logado pode ver como participante/candidato), então busca via o
  // fallback de gestão. Só dispara quando a busca normal já falhou, pra não
  // gastar uma chamada extra em toda visita normal de participante.
  const missaoGestaoQuery = useQuery({
    queryKey: ['me', 'missoes', 'gestao', 'detalhe', eventoAtivo?.id, missaoId],
    queryFn: () => meService.missaoDetalheGestao(eventoAtivo!.id, missaoId),
    enabled: !!managementMode && !missaoParticipante && !!eventoAtivo?.id,
  });

  const missao = missaoParticipante ?? missaoGestaoQuery.data;

  const [activeTab, setActiveTab] = React.useState<DetailTab>('inscritos');
  const [desistirModalVisible, setDesistirModalVisible] = React.useState(false);
  const [desistirMotivo, setDesistirMotivo] = React.useState('');
  const [desistirValidationError, setDesistirValidationError] = React.useState(false);

  const invalidateMissionQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
    queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
  };

  const showOfflineReadOnlyAlert = () => {
    Alert.alert(t('missoes.offline.title'), t('missoes.offline.body'));
  };

  const runOrOfflineGuard = (fn: () => void) => {
    if (isOffline) {
      showOfflineReadOnlyAlert();
      return;
    }
    fn();
  };

  const toggleMissionStatus = useMutation({
    mutationFn: (id: number) => meService.toggleMissao(id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message ?? t('missoes.card.toggle_error_body');
      if (code === 'MISSAO_VENCIDA' || code === 'MISSAO_REABERTURA_PRAZO_VENCIDO') {
        Alert.alert(t('missoes.card.deadline_expired_title'), msg);
      } else {
        Alert.alert(t('missoes.common.error_title'), msg);
      }
    },
  });

  const assumirMissao = useMutation({
    mutationFn: (id: number) => meService.assumirMissao(id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.card.assumir_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const assumirTarefaPublica = useMutation({
    mutationFn: (id: number) => meService.assumirTarefaPublica(id, eventoAtivo!.id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.assumir_publica_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const iniciarMissao = useMutation({
    mutationFn: (id: number) => meService.iniciarMissao(id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.iniciar_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const finalizarMissao = useMutation({
    mutationFn: (id: number) => meService.finalizarMissao(id),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.finalizar_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const desistirMissao = useMutation({
    mutationFn: (vars: { missaoId: number; motivo: string }) => meService.desistirMissao(vars.missaoId, vars.motivo),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.tasks.desistir_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const toggleChecklistItem = useMutation({
    mutationFn: (itemId: number) => meService.toggleChecklistItem(itemId),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.common.error_title');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const uploadFotos = useMutation({
    mutationFn: (vars: { missaoId: number; files: Array<{ uri: string; name: string; mimeType?: string }> }) => (
      meService.uploadMissaoFotos(vars.missaoId, vars.files)
    ),
    onSuccess: invalidateMissionQueries,
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.detail.fotos_upload_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  const anyMutationPending = toggleMissionStatus.isPending
    || assumirMissao.isPending
    || assumirTarefaPublica.isPending
    || iniciarMissao.isPending
    || finalizarMissao.isPending
    || desistirMissao.isPending;

  // Ações de coordenador (managementMode) -- mesmo endpoint/ações que o
  // painel de gestão usa (MissoesScreen.tsx), só que disparadas direto do
  // detalhe. Editar continua reaproveitando o form existente lá (não duplica
  // um form de edição aqui), por isso navega de volta em vez de mutar.
  const gestaoAction = useMutation({
    mutationFn: (payload: Record<string, unknown>) => meService.acaoGestaoMissoes(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', 'gestao', 'detalhe', eventoAtivo?.id, missaoId] });
      invalidateMissionQueries();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? t('missoes.manage.action_error_body');
      Alert.alert(t('missoes.common.error_title'), msg);
    },
  });

  if (!missao) {
    return (
      <View style={styles.detailCenteredState}>
        {missoesQuery.isLoading || missaoGestaoQuery.isLoading ? (
          <ActivityIndicator size="large" color={colors.brand.primary} />
        ) : (
          <>
            <MaterialCommunityIcons name="alert-circle-outline" size={40} color={colors.text.muted} />
            <Text style={typography.h3}>{t('missoes.detail.not_found_title')}</Text>
            <Text style={[typography.bodySmall, { textAlign: 'center' }]}>
              {t('missoes.detail.not_found_body')}
            </Text>
          </>
        )}
      </View>
    );
  }

  // Derived state mirrors MissaoCard.tsx so the same business rules decide
  // which actions are offered here -- kept in sync manually, not extracted
  // into a shared hook, to avoid touching the already-reviewed card component.
  const targetUserIds = missao.usuario_ids?.length ? missao.usuario_ids : (missao.usuario_id ? [missao.usuario_id] : []);
  const isIndividual = targetUserIds.length > 0;
  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const missaoEncerrada = missao.status === 'CONCLUIDA';
  const missaoCancelada = missao.status === 'CANCELADA';
  const emExecucao = missao.status === 'EM_EXECUCAO';
  const euSouExecutor = isQualquer && missao.executor_usuario_id === currentUserId;
  const concluida = missao.status_usuario === 'CONCLUIDA';
  const emAndamento = missao.status_usuario === 'EM_ANDAMENTO';
  const deadlineAt = parseMissionDate(missao.prazo_at);
  const vencida = deadlineAt ? deadlineAt.getTime() <= Date.now() : missao.vencida;
  const canUndoAfterDeadline = !(vencida && concluida);

  const podeToggle = !missao.publico_pool && !missaoEncerrada && !missaoCancelada && (
    isQualquer
      ? euSouExecutor && (emExecucao || emAndamento || (concluida && canUndoAfterDeadline))
      : (!concluida || canUndoAfterDeadline)
  );
  const podeAssumirLegado = !missao.publico_pool && isQualquer && missao.status === 'ATIVA';
  const podeDesistirLegado = !missao.publico_pool && isQualquer && euSouExecutor && emAndamento && !!missao.pode_desistir;
  const podeAutoatribuir = missao.publico_pool && missao.pode_autoatribuir;
  const podeIniciarPool = missao.publico_pool && missao.pode_iniciar;
  const podeFinalizarPool = missao.publico_pool && missao.pode_finalizar;
  const podeDesistirPool = missao.publico_pool && missao.pode_desistir;
  const podeQueroExecutar = podeAssumirLegado || podeAutoatribuir;
  const podeDesistir = podeDesistirLegado || podeDesistirPool;
  // Mesmo criterio ja usado para habilitar o botao Concluir -- quem pode
  // fechar a missao agora e quem esta responsavel por ela no momento.
  const podeAnexarFotos = podeToggle || podeFinalizarPool;

  const visibleMembros = isIndividual
    ? missao.membros.filter((m) => targetUserIds.includes(m.usuario_id))
    : missao.membros;
  const membrosConcluidos = visibleMembros.filter((m) => m.status_membro === 'CONCLUIDA');
  const inscritosCount = isIndividual ? targetUserIds.length : visibleMembros.length;

  let badgeLabel = t('missoes.card.badge_pending');
  let badgeStyle = styles.statusAtiva;
  const showFeita = isQualquer ? concluida : missaoEncerrada;
  if (missaoCancelada) {
    badgeLabel = t('missoes.card.badge_cancelled');
    badgeStyle = styles.statusEncerrada;
  } else if (vencida && !concluida) {
    badgeLabel = t('missoes.card.badge_overdue');
    badgeStyle = styles.statusVencida;
  } else if (showFeita) {
    badgeLabel = t('missoes.card.badge_done');
    badgeStyle = styles.statusDone;
  } else if (missaoEncerrada) {
    badgeLabel = t('missoes.card.badge_closed');
    badgeStyle = styles.statusEncerrada;
  } else if (emAndamento) {
    badgeLabel = t('missoes.card.badge_in_progress');
    badgeStyle = styles.statusExec;
  } else if (emExecucao && !euSouExecutor) {
    badgeLabel = t('missoes.card.badge_in_execution');
    badgeStyle = styles.statusExec;
  }

  const tipoLabel = isIndividual ? t('missoes.detail.badge_individual') : t('missoes.detail.badge_equipe');
  const priorityChipStyle = missao.prioridade === 'urgente'
    ? styles.detailPriorityChipUrgente
    : missao.prioridade === 'importante'
      ? styles.detailPriorityChipImportante
      : styles.detailPriorityChipNormal;
  const priorityLabel = t(`missoes.detail.prioridade_${missao.prioridade}`);

  // Fallback for missions persisted to operationalCacheDb by an app build
  // that predates the checklist fields -- the Missao type requires them, but
  // a stale cache entry on disk can still lack them at runtime.
  const checklistItems = missao.checklist ?? [];
  const checklistProgresso = missao.checklist_progresso ?? { concluidos: 0, total: 0 };
  const fotosItems = missao.fotos ?? [];

  const openDesistirModal = () => {
    setDesistirMotivo('');
    setDesistirValidationError(false);
    setDesistirModalVisible(true);
  };

  const confirmDesistir = () => {
    const motivoTrimmed = desistirMotivo.trim();
    if (!motivoTrimmed) {
      setDesistirValidationError(true);
      return;
    }

    desistirMissao.mutate({ missaoId: missao.id, motivo: motivoTrimmed });
    setDesistirModalVisible(false);
  };

  const pickAndUploadFotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
    });

    if (result.canceled || !result.assets?.length) {
      return;
    }

    const files = result.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.fileName ?? 'foto.jpg',
      mimeType: asset.mimeType ?? 'image/jpeg',
    }));

    runOrOfflineGuard(() => uploadFotos.mutate({ missaoId: missao.id, files }));
  };

  return (
    <ScrollView style={styles.detailContainer} contentContainerStyle={styles.detailContent}>
      <View>
        <View style={styles.detailBadgeRow}>
          <View style={[styles.missaoStatusBadge, badgeStyle]}>
            <Text style={styles.missaoStatusText}>{badgeLabel}</Text>
          </View>
          <View style={styles.detailTypeBadge}>
            <Text style={styles.detailTypeBadgeText}>{tipoLabel}</Text>
          </View>
        </View>
        <Text style={styles.detailTitle}>{missao.titulo}</Text>
      </View>

      {!!missao.descricao && (
        <Card>
          <Text style={styles.detailDescription}>{missao.descricao}</Text>
        </Card>
      )}

      <Card>
        <View style={styles.detailMetaGrid}>
          <View style={styles.detailMetaItem}>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_inicio')}</Text>
            <Text style={styles.detailMetaValue}>{missao.inicio_at ? formatMissionDate(missao.inicio_at) : '—'}</Text>
          </View>
          <View style={styles.detailMetaItem}>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_fim')}</Text>
            <Text style={styles.detailMetaValue}>{missao.prazo_at ? formatMissionDate(missao.prazo_at) : '—'}</Text>
          </View>
          <View style={styles.detailMetaItem}>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_local')}</Text>
            <Text style={styles.detailMetaValue}>{missao.localizacao ?? '—'}</Text>
          </View>
          {missao.vagas_total !== null && (
            <View style={styles.detailMetaItem}>
              <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_vagas')}</Text>
              <Text style={styles.detailMetaValue}>{missao.vagas_preenchidas}/{missao.vagas_total}</Text>
            </View>
          )}
          {!!missao.publico_pool && !!missao.origem_equipe_nome && (
            <View style={styles.detailMetaItem}>
              <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_origem')}</Text>
              <Text style={styles.detailMetaValue}>{missao.origem_equipe_nome}</Text>
            </View>
          )}
          <View style={styles.detailMetaItem}>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_inscritos')}</Text>
            <Text style={styles.detailMetaValue}>{inscritosCount}</Text>
          </View>
          <View style={styles.detailMetaItem}>
            <Text style={styles.detailMetaLabel}>{t('missoes.detail.meta_prioridade')}</Text>
            <View style={[styles.detailPriorityChip, priorityChipStyle]}>
              <Text style={styles.detailPriorityChipText}>{priorityLabel}</Text>
            </View>
          </View>
        </View>
      </Card>

      <View style={styles.detailTabsRow}>
        <TouchableOpacity
          style={[styles.detailTabChip, activeTab === 'inscritos' && styles.detailTabChipActive]}
          onPress={() => setActiveTab('inscritos')}
        >
          <Text style={[styles.detailTabChipText, activeTab === 'inscritos' && styles.detailTabChipTextActive]}>
            {t('missoes.detail.tab_inscritos', { done: membrosConcluidos.length, total: visibleMembros.length })}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.detailTabChip, activeTab === 'checklist' && styles.detailTabChipActive]}
          onPress={() => setActiveTab('checklist')}
        >
          <Text style={[styles.detailTabChipText, activeTab === 'checklist' && styles.detailTabChipTextActive]}>
            {t('missoes.detail.tab_checklist')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.detailTabChip, activeTab === 'fotos' && styles.detailTabChipActive]}
          onPress={() => setActiveTab('fotos')}
        >
          <Text style={[styles.detailTabChipText, activeTab === 'fotos' && styles.detailTabChipTextActive]}>
            {t('missoes.detail.tab_fotos', { count: fotosItems.length })}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'inscritos' && (
        <View style={styles.detailTabContent}>
          {visibleMembros.length === 0 ? (
            <View style={styles.detailEmptyState}>
              <MaterialCommunityIcons name="account-group-outline" size={32} color={colors.text.muted} />
              <Text style={styles.detailEmptyStateText}>{t('missoes.detail.inscritos_empty_title')}</Text>
              {!!podeAutoatribuir && (
                <Button
                  label={t('missoes.detail.inscritos_empty_cta')}
                  variant="primary"
                  size="sm"
                  loading={assumirTarefaPublica.isPending}
                  disabled={anyMutationPending}
                  onPress={() => runOrOfflineGuard(() => assumirTarefaPublica.mutate(missao.id))}
                />
              )}
            </View>
          ) : (
            visibleMembros.map((m) => (
              <View key={m.usuario_id} style={styles.detailMembroRow}>
                <MaterialCommunityIcons
                  name={m.status_membro === 'CONCLUIDA' ? 'check-circle' : 'circle-outline'}
                  size={16}
                  color={m.status_membro === 'CONCLUIDA' ? colors.status.active : colors.text.muted}
                />
                <Text style={[styles.detailMembroNome, m.status_membro !== 'CONCLUIDA' && styles.detailMembroNomePendente]}>
                  {m.nome}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      {activeTab === 'checklist' && (
        <View style={styles.detailTabContent}>
          {checklistProgresso.total > 0 && (
            <Text style={styles.detailChecklistProgress}>
              {t('missoes.detail.checklist_progress_label', checklistProgresso)}
            </Text>
          )}
          {checklistItems.length === 0 ? (
            <View style={styles.detailEmptyState}>
              <MaterialCommunityIcons name="checkbox-blank-outline" size={32} color={colors.text.muted} />
              <Text style={styles.detailEmptyStateText}>{t('missoes.detail.checklist_empty')}</Text>
            </View>
          ) : (
            checklistItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.detailChecklistRow}
                activeOpacity={0.7}
                disabled={toggleChecklistItem.isPending || isOffline}
                onPress={() => runOrOfflineGuard(() => toggleChecklistItem.mutate(item.id))}
              >
                <MaterialCommunityIcons
                  name={item.concluido ? 'checkbox-marked' : 'checkbox-blank-outline'}
                  size={20}
                  color={item.concluido ? colors.status.active : colors.text.muted}
                />
                <Text style={[styles.detailChecklistDescricao, item.concluido && styles.detailChecklistDescricaoDone]}>
                  {item.descricao}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {activeTab === 'fotos' && (
        <View style={styles.detailTabContent}>
          {!!podeAnexarFotos && (
            <Button
              label={t('missoes.detail.fotos_adicionar_cta')}
              variant="secondary"
              size="sm"
              loading={uploadFotos.isPending}
              disabled={uploadFotos.isPending || isOffline}
              onPress={pickAndUploadFotos}
            />
          )}
          {fotosItems.length === 0 ? (
            <View style={styles.detailEmptyState}>
              <MaterialCommunityIcons name="image-multiple-outline" size={32} color={colors.text.muted} />
              <Text style={styles.detailEmptyStateText}>{t('missoes.detail.fotos_empty')}</Text>
            </View>
          ) : (
            <View style={styles.detailFotosGrid}>
              {fotosItems.filter((foto) => !!foto.caminho).map((foto) => (
                <Image
                  key={foto.id}
                  source={{ uri: resolveUploadUrl(foto.caminho) }}
                  style={styles.detailFotoThumb}
                />
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.detailActionsBar}>
        {checklistItems.length > 0 && activeTab !== 'checklist' && (
          <Button
            label={t('missoes.detail.ver_checklist_cta')}
            variant="secondary"
            size="sm"
            style={styles.detailActionButton}
            onPress={() => setActiveTab('checklist')}
          />
        )}
        {podeQueroExecutar && (
          <Button
            label={t('missoes.detail.quero_executar_cta')}
            variant="primary"
            size="sm"
            style={styles.detailActionButton}
            loading={assumirMissao.isPending || assumirTarefaPublica.isPending}
            disabled={anyMutationPending}
            onPress={() => runOrOfflineGuard(() => (
              podeAutoatribuir ? assumirTarefaPublica.mutate(missao.id) : assumirMissao.mutate(missao.id)
            ))}
          />
        )}
        {!!podeIniciarPool && (
          <Button
            label={t('missoes.card.iniciar_cta')}
            variant="secondary"
            size="sm"
            style={styles.detailActionButton}
            loading={iniciarMissao.isPending}
            disabled={anyMutationPending}
            onPress={() => runOrOfflineGuard(() => iniciarMissao.mutate(missao.id))}
          />
        )}
        {(podeToggle || !!podeFinalizarPool) && (
          <Button
            label={concluida ? t('missoes.card.undo_cta') : (podeFinalizarPool ? t('missoes.card.finalizar_cta') : t('missoes.card.complete_cta_button'))}
            variant="primary"
            size="sm"
            style={styles.detailActionButton}
            loading={toggleMissionStatus.isPending || finalizarMissao.isPending}
            disabled={anyMutationPending}
            onPress={() => runOrOfflineGuard(() => (
              podeFinalizarPool ? finalizarMissao.mutate(missao.id) : toggleMissionStatus.mutate(missao.id)
            ))}
          />
        )}
        {podeDesistir && (
          <Button
            label={t('missoes.card.desistir_cta')}
            variant="danger"
            size="sm"
            style={styles.detailActionButton}
            disabled={anyMutationPending}
            onPress={() => runOrOfflineGuard(openDesistirModal)}
          />
        )}
      </View>

      {/* O fetch de detalhe (missaoGestaoQuery) é autorizado por evento inteiro
          (canManageMissionEvent), mas as mutações abaixo passam pelo mesmo
          endpoint gestaoMissoes team-scoped que o painel de gestão usa --
          o servidor sempre reforça o escopo por equipe, então isso só quebra
          (com alerta, não silenciosamente) se managementMode um dia for
          passado a partir de algum lugar fora do kanban team-scoped atual. */}
      {!!managementMode && (
        <View style={styles.detailActionsBar}>
          {missao.equipe_id !== null ? (
            <>
              <Button
                label={t('missoes.manage.edit_cta')}
                variant="secondary"
                size="sm"
                style={styles.detailActionButton}
                onPress={() => navigation.navigate('MissoesList', { editMissaoId: missao.id, editEquipeId: missao.equipe_id! })}
              />
              {(missao.tipo_conclusao !== 'TODOS' || missao.status === 'CONCLUIDA') && (
                <Button
                  label={missao.status === 'CONCLUIDA' ? t('missoes.manage.reopen_cta') : t('missoes.manage.conclude_cta')}
                  variant="primary"
                  size="sm"
                  style={styles.detailActionButton}
                  loading={gestaoAction.isPending}
                  disabled={gestaoAction.isPending}
                  onPress={() => runOrOfflineGuard(() => gestaoAction.mutate({
                    action: missao.status === 'CONCLUIDA' ? 'reativar_missao' : 'concluir_missao',
                    evento_id: eventoAtivo!.id,
                    equipe_id: missao.equipe_id,
                    missao_id: missao.id,
                  }))}
                />
              )}
              <Button
                label={t('missoes.manage.remove_cta')}
                variant="danger"
                size="sm"
                style={styles.detailActionButton}
                disabled={gestaoAction.isPending}
                onPress={() => runOrOfflineGuard(() => {
                  Alert.alert(
                    t('missoes.manage.remove_mission_title'),
                    t('missoes.manage.remove_mission_confirm', { title: missao.titulo }),
                    [
                      { text: t('missoes.card.cancel_cta'), style: 'cancel' },
                      {
                        text: t('missoes.manage.remove_cta'),
                        style: 'destructive',
                        onPress: () => {
                          gestaoAction.mutate({
                            action: 'delete_missao',
                            evento_id: eventoAtivo!.id,
                            equipe_id: missao.equipe_id,
                            missao_id: missao.id,
                          }, {
                            onSuccess: () => navigation.goBack(),
                          });
                        },
                      },
                    ],
                  );
                })}
              />
            </>
          ) : (
            <Text style={typography.bodySmall}>{t('missoes.detail.pool_edit_unavailable')}</Text>
          )}
        </View>
      )}

      <Modal
        visible={desistirModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDesistirModalVisible(false)}
      >
        <Pressable style={styles.dtpOverlay} onPress={() => setDesistirModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.dtpHandle} />
            <View style={styles.dtpHeader}>
              <Text style={styles.dtpTitle}>{t('missoes.tasks.desistir_modal_title')}</Text>
              <TouchableOpacity onPress={() => setDesistirModalVisible(false)} style={styles.dtpClose}>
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
    </ScrollView>
  );
}
