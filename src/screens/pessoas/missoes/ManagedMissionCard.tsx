import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { MissaoParticipationStatus, MissionManagementState } from '@/services/me.service';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { formatMissionDateTime } from './missoes.utils';

// Espelha TeamMissionService::ACTIVE_PARTICIPATION_STATUSES no backend --
// remover_participante rejeita qualquer outro status (ex: CONCLUIDA,
// DESISTIU, REMOVIDA), então o botão só deve aparecer para esses.
export const REMOVABLE_STATUSES: MissaoParticipationStatus[] = ['PENDENTE', 'AUTOATRIBUIDA', 'EM_ANDAMENTO'];

export function ManagedMissionCard({
  missao,
  expanded,
  onToggleExpanded,
  onEdit,
  onToggleStatus,
  onDelete,
  onViewDetails,
  onRemoveMember,
  onReassignMember,
}: {
  missao: MissionManagementState['missoes'][number];
  expanded: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
  onViewDetails?: () => void;
  onRemoveMember?: (usuarioId: number, nome: string) => void;
  onReassignMember?: (usuarioId: number, nome: string) => void;
}) {
  const { t } = useTranslation();
  const membrosConcluidos = missao.membros.filter((membro) => membro.status_membro === 'CONCLUIDA');
  const membrosPendentes = missao.membros.filter((membro) => membro.status_membro !== 'CONCLUIDA');
  const targetNames = missao.usuario_nomes?.length
    ? missao.usuario_nomes
    : (missao.usuario_id ? [`#${missao.usuario_id}`] : []);
  const podeConcluirDireto = missao.tipo_conclusao !== 'TODOS' || missao.status === 'CONCLUIDA';
  const createdAtLabel = formatMissionDateTime(missao.created_at);

  return (
    <View style={styles.managerBlock}>
      <TouchableOpacity activeOpacity={0.8} onPress={onToggleExpanded} style={styles.managerBlockHeader}>
        <View style={styles.managerBlockTitleWrap}>
          <Text style={styles.managerRowTitle}>{missao.titulo}</Text>
          {!!createdAtLabel && <Text style={styles.managerRowMeta}>{t('missoes.manage.created_at', { date: createdAtLabel })}</Text>}
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.text.muted}
        />
      </TouchableOpacity>
      {!!missao.descricao && <Text style={styles.managerRowMeta}>{missao.descricao}</Text>}
      {!!missao.publico_pool && !!missao.origem_equipe_nome && (
        <Text style={styles.managerRowMeta}>{t('missoes.manage.origem_equipe', { name: missao.origem_equipe_nome })}</Text>
      )}
      {!!targetNames.length && (
        <Text style={styles.managerRowMeta}>{t('missoes.manage.target_names', { names: targetNames.join(', ') })}</Text>
      )}
      {!!missao.inicio_at && (
        <Text style={styles.managerRowMeta}>{t('missoes.manage.starts_at', { date: formatMissionDateTime(missao.inicio_at) })}</Text>
      )}
      {!!missao.prazo_at && (
        <Text style={styles.managerRowMeta}>{t('missoes.manage.deadline_at', { date: formatMissionDateTime(missao.prazo_at) })}</Text>
      )}
      <View style={styles.managerMissionStatusRow}>
        <View style={[styles.statusBadge, missao.status === 'CONCLUIDA' ? styles.statusDone : styles.statusAtiva]}>
          <Text style={styles.statusText}>
            {missao.status === 'CONCLUIDA' ? t('missoes.manage.status_concluded') : t('missoes.manage.status_active')}
          </Text>
        </View>
        <Text style={styles.managerMissionSummary}>
          {t('missoes.manage.members_completed_count', { done: membrosConcluidos.length, total: missao.membros.length })}
        </Text>
      </View>
      {expanded && (
        <View style={styles.managerMemberLists}>
          {!!membrosConcluidos.length && (
            <View style={styles.managerMemberGroup}>
              <Text style={styles.managerMemberGroupTitle}>{t('missoes.manage.completed_group_title')}</Text>
              {membrosConcluidos.map((membro) => (
                <View key={`done-${missao.id}-${membro.usuario_id}`} style={styles.membroRow}>
                  <MaterialCommunityIcons name="check-circle" size={13} color={colors.status.active} />
                  <Text style={styles.membroNome}>{membro.nome}</Text>
                </View>
              ))}
            </View>
          )}
          {!!membrosPendentes.length && (
            <View style={styles.managerMemberGroup}>
              <Text style={styles.managerMemberGroupTitle}>{t('missoes.manage.pending_group_title')}</Text>
              {membrosPendentes.map((membro) => (
                <View key={`pending-${missao.id}-${membro.usuario_id}`} style={styles.membroRow}>
                  <MaterialCommunityIcons
                    name={membro.status_membro === 'EM_ANDAMENTO' ? 'progress-check' : 'circle-outline'}
                    size={13}
                    color={membro.status_membro === 'EM_ANDAMENTO' ? colors.brand.accent : colors.text.muted}
                  />
                  <Text style={styles.membroNome}>{membro.nome}</Text>
                  {!!onReassignMember && REMOVABLE_STATUSES.includes(membro.status_membro) && (
                    <TouchableOpacity
                      onPress={() => onReassignMember(membro.usuario_id, membro.nome)}
                      style={styles.removeMemberBtn}
                      accessibilityLabel={t('missoes.manage.reassign_member_cta')}
                    >
                      <MaterialCommunityIcons name="account-switch-outline" size={15} color={colors.brand.accent} />
                    </TouchableOpacity>
                  )}
                  {!!onRemoveMember && REMOVABLE_STATUSES.includes(membro.status_membro) && (
                    <TouchableOpacity
                      onPress={() => onRemoveMember(membro.usuario_id, membro.nome)}
                      style={styles.removeMemberBtn}
                      accessibilityLabel={t('missoes.manage.remove_member_cta')}
                    >
                      <MaterialCommunityIcons name="account-remove-outline" size={15} color={colors.status.critical} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      )}
      <View style={styles.choiceList}>
        <TouchableOpacity onPress={onEdit} style={styles.miniAction}>
          <Text style={styles.miniActionText}>{t('missoes.manage.edit_cta')}</Text>
        </TouchableOpacity>
        {podeConcluirDireto && (
          <TouchableOpacity onPress={onToggleStatus} style={styles.miniAction}>
            <Text style={styles.miniActionText}>
              {missao.status === 'CONCLUIDA' ? t('missoes.manage.reopen_cta') : t('missoes.manage.conclude_cta')}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={onDelete} style={styles.miniAction}>
          <Text style={styles.miniActionText}>{t('missoes.manage.remove_cta')}</Text>
        </TouchableOpacity>
      </View>
      {!!onViewDetails && (
        <TouchableOpacity onPress={onViewDetails} style={styles.verDetalhesBtn} activeOpacity={0.8}>
          <Text style={styles.verDetalhesBtnText}>{t('missoes.card.ver_detalhes_cta')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
