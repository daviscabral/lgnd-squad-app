import React from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Missao } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { parseMissionDate, formatMissionDate, getMissionUrgencyMeta } from './missoes.utils';

export function MissaoCard({
  missao,
  currentUserId,
  onToggle,
  onAssumirTarefa,
  onAssumirPublica,
  onIniciar,
  onFinalizar,
  onDesistir,
  disabled,
  timelineNow,
}: {
  missao: Missao;
  currentUserId: number;
  onToggle: () => void;
  onAssumirTarefa: () => void;
  onAssumirPublica?: () => void;
  onIniciar?: () => void;
  onFinalizar?: () => void;
  onDesistir?: () => void;
  disabled?: boolean;
  timelineNow?: number;
}) {
  const { t } = useTranslation();
  const [membrosExpanded, setMembrosExpanded] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  const targetUserIds = missao.usuario_ids?.length ? missao.usuario_ids : (missao.usuario_id ? [missao.usuario_id] : []);
  const isIndividual = targetUserIds.length > 0;
  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const missaoEncerrada = missao.status === 'CONCLUIDA';
  const emExecucao = missao.status === 'EM_EXECUCAO';
  const euSouExecutor = isQualquer && missao.executor_usuario_id === currentUserId;
  const concluida = missao.status_usuario === 'CONCLUIDA';
  const encerrada = missaoEncerrada && !concluida;
  const emAndamento = missao.status_usuario === 'EM_ANDAMENTO';
  const deadlineAt = React.useMemo(
    () => parseMissionDate(missao.prazo_at),
    [missao.prazo_at],
  );
  const urgencyMeta = getMissionUrgencyMeta(missao, currentUserId, timelineNow ?? Date.now(), t);
  const vencida = deadlineAt
    ? deadlineAt.getTime() <= (timelineNow ?? Date.now())
    : missao.vencida;

  React.useEffect(() => {
    if (concluida || encerrada) setExpanded(false);
  }, [concluida, encerrada]);

  const isCollapsed = (concluida || encerrada) && !expanded;
  const canUndoAfterDeadline = !(vencida && concluida);

  // For QUALQUER: can the current user toggle? Only if they are executor.
  // For TODOS: always toggleable unless mission is closed.
  // Pool tasks go through assumir/iniciar/finalizar/desistir instead — never
  // the legacy toggle, even if their status would otherwise satisfy it.
  const podeToggle = !missao.publico_pool && !missaoEncerrada && (
    isQualquer
      ? euSouExecutor && (emExecucao || emAndamento || (concluida && canUndoAfterDeadline))
      : (!concluida || canUndoAfterDeadline)
  );
  const visibleMembros = isIndividual
    ? missao.membros.filter((m) => targetUserIds.includes(m.usuario_id))
    : missao.membros;
  const hasOtherPendingMembers = !isQualquer && visibleMembros.some(
    (m) => m.usuario_id !== currentUserId && m.status_membro !== 'CONCLUIDA',
  );
  const markingWillCloseMission = !concluida && (isQualquer || !hasOtherPendingMembers);
  const metaIcon = isIndividual ? 'account' : 'account-group';
  const metaLabel = isIndividual ? t('missoes.card.meta_for_you') : missao.equipe_nome;

  const handleToggle = () => {
    if (markingWillCloseMission) {
      Alert.alert(
        t('missoes.card.confirm_completion_title'),
        vencida
          ? t('missoes.card.confirm_completion_overdue')
          : isQualquer
          ? t('missoes.card.confirm_completion_qualquer')
          : t('missoes.card.confirm_completion_todos'),
        [
          { text: t('missoes.card.cancel_cta'), style: 'cancel' },
          { text: t('missoes.card.complete_cta'), style: 'destructive', onPress: onToggle },
        ],
      );
      return;
    }

    onToggle();
  };

  // Show "Assumir" when QUALQUER + ATIVA + user hasn't assumed yet.
  // Pool tasks use the new "autoatribuir-se" CTA instead, never this one.
  const podeAssumir = !missao.publico_pool && isQualquer && missao.status === 'ATIVA';

  // Accent color
  const accentStyle = vencida
    ? styles.missaoAccentVencida
    : concluida
      ? styles.missaoAccentDone
      : emExecucao
        ? styles.missaoAccentExec
        : styles.missaoAccent;

  // Badge label
  let badgeLabel = t('missoes.card.badge_pending');
  let badgeStyle = styles.statusAtiva;
  // For TODOS: personal completion ≠ mission done — badge tracks mission status, not user status.
  // For QUALQUER: user completing = mission done, so personal status drives the badge.
  const showFeita = isQualquer ? concluida : missaoEncerrada;
  if (vencida && !concluida) { badgeLabel = t('missoes.card.badge_overdue'); badgeStyle = styles.statusVencida; }
  else if (showFeita) { badgeLabel = t('missoes.card.badge_done'); badgeStyle = styles.statusDone; }
  else if (missaoEncerrada) { badgeLabel = t('missoes.card.badge_closed'); badgeStyle = styles.statusEncerrada; }
  else if (emAndamento) { badgeLabel = t('missoes.card.badge_in_progress'); badgeStyle = styles.statusExec; }
  else if (emExecucao && !euSouExecutor) { badgeLabel = t('missoes.card.badge_in_execution'); badgeStyle = styles.statusExec; }

  // Helper text
  let helperText = '';
  if (vencida && concluida) {
    helperText = t('missoes.card.helper_completed_after_deadline');
  } else if (vencida && !concluida) {
    helperText = isIndividual
      ? t('missoes.card.helper_overdue_individual')
      : t('missoes.card.helper_overdue_team');
  } else if (missaoEncerrada && !concluida) {
    helperText = t('missoes.card.helper_closed_by_coordination');
  } else if (isIndividual) {
    helperText = concluida
      ? ''
      : t('missoes.card.helper_tap_to_complete');
  } else if (isQualquer) {
    if (missao.status === 'ATIVA') {
      helperText = t('missoes.card.helper_nobody_assumed');
    } else if (emExecucao && !euSouExecutor) {
      const executor = visibleMembros.find((m) => m.usuario_id === missao.executor_usuario_id);
      helperText = executor
        ? t('missoes.card.helper_in_execution_by', { name: executor.nome })
        : t('missoes.card.helper_in_execution_by_other');
    } else if (euSouExecutor && emAndamento) {
      helperText = t('missoes.card.helper_tap_to_complete');
    } else if (euSouExecutor && concluida) {
      helperText = missaoEncerrada || !canUndoAfterDeadline ? '' : t('missoes.card.helper_tap_to_undo');
    }
  } else {
    helperText = missaoEncerrada
      ? ''
      : concluida
        ? (canUndoAfterDeadline ? t('missoes.card.helper_tap_to_mark_pending') : '')
        : hasOtherPendingMembers
          ? t('missoes.card.helper_tap_to_complete_your_part')
          : t('missoes.card.helper_tap_to_complete_for_team');
  }

  // Members for collapse
  const showMembros = !isIndividual && visibleMembros.length > 0;
  const membrosConcluidos = visibleMembros.filter((m) => m.status_membro === 'CONCLUIDA');
  const membrosPendentes = visibleMembros.filter((m) => m.status_membro !== 'CONCLUIDA');
  const collapseLabel = isQualquer
    ? t('missoes.card.collapse_qualquer', { done: membrosConcluidos.length })
    : t('missoes.card.collapse_todos', { done: membrosConcluidos.length, total: visibleMembros.length });

  return (
    <Card style={[
      styles.missaoCard,
      disabled && styles.cardDisabled,
      (concluida || encerrada) && styles.cardConcluida,
      urgencyMeta.level === 'warning' && styles.cardUrgencyWarning,
      (urgencyMeta.level === 'critical' || urgencyMeta.level === 'overdue') && styles.cardUrgencyCritical,
    ].filter(Boolean) as any}>
      <View style={accentStyle} />
      <View style={styles.alocContent}>
        {/* Title row: expands when collapsed; collapses when expanded+concluida; toggles status otherwise */}
        <TouchableOpacity
          activeOpacity={isCollapsed || concluida || encerrada ? 0.7 : (podeToggle ? 0.8 : 1)}
          onPress={
            isCollapsed
              ? () => setExpanded(true)
              : (concluida && !isQualquer && !missaoEncerrada && podeToggle)
                ? handleToggle
                : (concluida || encerrada)
                  ? () => setExpanded(false)
                  : podeToggle ? handleToggle : undefined
          }
          disabled={!isCollapsed && !concluida && !encerrada && (disabled || !podeToggle)}
        >
          <View style={styles.missaoRow}>
            <MaterialCommunityIcons
              name={concluida || encerrada ? 'check-circle' : emAndamento ? 'progress-check' : 'circle-outline'}
              size={18}
              color={concluida ? colors.status.active : encerrada ? colors.brand.primary : emAndamento ? colors.brand.accent : colors.brand.primary}
            />
            <Text style={[styles.missaoTitulo, (concluida || encerrada) && styles.missaoTituloDone]}>
              {missao.titulo}
            </Text>
          </View>
        </TouchableOpacity>

        {!isCollapsed && (
          <>
            {!!missao.descricao && (
              <Text style={[styles.missaoDesc, (concluida || encerrada) && styles.missaoDescDone]}>{missao.descricao}</Text>
            )}

            {/* Meta row */}
            <View style={styles.alocRow}>
              <MaterialCommunityIcons name={metaIcon} size={14} color={colors.text.muted} />
              <Text style={[styles.missaoMeta, (concluida || encerrada) && styles.missaoMetaDone]}>{metaLabel}</Text>
              <View style={[styles.statusBadge, badgeStyle]}>
                <Text style={styles.statusText}>{badgeLabel}</Text>
              </View>
              {isQualquer && !isIndividual && (
                <View style={styles.tipoBadge}>
                  <Text style={styles.tipoText}>{t('missoes.card.tipo_qualquer_badge')}</Text>
                </View>
              )}
            </View>

            {!!missao.prazo_at && (
              <View style={styles.prazoRow}>
                <MaterialCommunityIcons
                  name="clock-alert-outline"
                  size={12}
                  color={vencida ? colors.status.critical : colors.text.muted}
                />
                <Text style={[styles.prazoText, vencida && styles.prazoTextVencida]}>
                  {t('missoes.card.deadline_label', { date: formatMissionDate(missao.prazo_at) })}
                </Text>
              </View>
            )}

            {!!urgencyMeta.label && (
              <View style={[
                styles.urgencyPill,
                urgencyMeta.tone === 'critical' ? styles.urgencyPillCritical : styles.urgencyPillWarning,
              ]}>
                <MaterialCommunityIcons
                  name={urgencyMeta.level === 'overdue' ? 'alert-circle-outline' : 'clock-fast'}
                  size={12}
                  color={urgencyMeta.tone === 'critical' ? colors.status.critical : colors.brand.accent}
                />
                <Text style={[
                  styles.urgencyPillText,
                  urgencyMeta.tone === 'critical' ? styles.urgencyPillTextCritical : styles.urgencyPillTextWarning,
                ]}>
                  {urgencyMeta.label}
                </Text>
              </View>
            )}

            {!!helperText && (
              <Text style={[styles.missaoHelperText, (concluida || encerrada) && styles.missaoHelperTextDone]}>
                {helperText}
              </Text>
            )}

            {/* Assumir button (QUALQUER + ATIVA) */}
            {podeAssumir && (
              <TouchableOpacity
                style={[styles.assumirBtn, disabled && styles.cardDisabled]}
                activeOpacity={0.8}
                disabled={disabled}
                onPress={onAssumirTarefa}
              >
                <MaterialCommunityIcons name="hand-pointing-right" size={15} color="#fff" />
                <Text style={styles.assumirBtnText}>{t('missoes.card.assumir_cta')}</Text>
              </TouchableOpacity>
            )}

            {/* Public pool participation actions: independent lifecycle from the
                team-owned toggle above, gated by the flags the backend already
                computes for this specific participation. */}
            {missao.publico_pool && (
              <View style={styles.poolActionsRow}>
                {missao.vagas_total !== null && (
                  <Text style={styles.poolVagasText}>
                    {t('missoes.card.vagas_indicator', { filled: missao.vagas_preenchidas, total: missao.vagas_total })}
                  </Text>
                )}
                <View style={styles.poolActionsButtons}>
                  {missao.pode_autoatribuir && !!onAssumirPublica && (
                    <TouchableOpacity
                      style={[styles.assumirBtn, disabled && styles.cardDisabled]}
                      activeOpacity={0.8}
                      disabled={disabled}
                      onPress={onAssumirPublica}
                    >
                      <MaterialCommunityIcons name="hand-pointing-right" size={15} color="#fff" />
                      <Text style={styles.assumirBtnText}>{t('missoes.card.assumir_publica_cta')}</Text>
                    </TouchableOpacity>
                  )}
                  {missao.pode_iniciar && !!onIniciar && (
                    <TouchableOpacity
                      style={[styles.poolSecondaryBtn, disabled && styles.cardDisabled]}
                      activeOpacity={0.8}
                      disabled={disabled}
                      onPress={onIniciar}
                    >
                      <Text style={styles.poolSecondaryBtnText}>{t('missoes.card.iniciar_cta')}</Text>
                    </TouchableOpacity>
                  )}
                  {missao.pode_finalizar && !!onFinalizar && (
                    <TouchableOpacity
                      style={[styles.poolSecondaryBtn, disabled && styles.cardDisabled]}
                      activeOpacity={0.8}
                      disabled={disabled}
                      onPress={onFinalizar}
                    >
                      <Text style={styles.poolSecondaryBtnText}>{t('missoes.card.finalizar_cta')}</Text>
                    </TouchableOpacity>
                  )}
                  {missao.pode_desistir && !!onDesistir && (
                    <TouchableOpacity
                      style={[styles.poolDangerBtn, disabled && styles.cardDisabled]}
                      activeOpacity={0.8}
                      disabled={disabled}
                      onPress={onDesistir}
                    >
                      <Text style={styles.poolDangerBtnText}>{t('missoes.card.desistir_cta')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* Members collapse */}
            {showMembros && (
              <>
                <TouchableOpacity
                  style={styles.collapseRow}
                  activeOpacity={0.7}
                  onPress={() => setMembrosExpanded((v) => !v)}
                >
                  <MaterialCommunityIcons
                    name={membrosExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.text.muted}
                  />
                  <Text style={styles.collapseLabel}>{collapseLabel}</Text>
                </TouchableOpacity>

                {membrosExpanded && (
                  <View style={styles.membrosList}>
                    {membrosConcluidos.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons name="check-circle" size={13} color={colors.status.active} />
                        <Text style={[styles.membroNome, (concluida || encerrada) && styles.membroNomeDone]}>{m.nome}</Text>
                      </View>
                    ))}
                    {!isQualquer && membrosPendentes.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons
                          name={m.status_membro === 'EM_ANDAMENTO' ? 'progress-check' : 'circle-outline'}
                          size={13}
                          color={m.status_membro === 'EM_ANDAMENTO' ? colors.brand.accent : colors.text.muted}
                        />
                        <Text style={[styles.membroNome, styles.membroNomePendente]}>{m.nome}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        )}
      </View>
    </Card>
  );
}
