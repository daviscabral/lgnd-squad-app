import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { TeamOption, ShiftOption } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';

export function MissionJoinCard({
  request,
  equipes,
  turnos,
  selectedEquipeId,
  selectedTurnoId,
  observacoes,
  loading,
  isMissaoEvent,
  requiresCandidatura,
  candidaturaStatus,
  onEquipeSelect,
  onTurnoSelect,
  onObservacoesChange,
  onSubmit,
}: {
  request: { status: string; equipe_nome: string; turno_nome: string; observacoes: string } | null;
  equipes: TeamOption[];
  turnos: ShiftOption[];
  selectedEquipeId: number | null;
  selectedTurnoId: number | null;
  observacoes: string;
  loading: boolean;
  isMissaoEvent?: boolean;
  requiresCandidatura?: boolean;
  candidaturaStatus?: string | null;
  onEquipeSelect: (id: number | null) => void;
  onTurnoSelect: (id: number | null) => void;
  onObservacoesChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const hasPendingRequest = request?.status === 'PENDENTE';
  const candidaturaAprovada = candidaturaStatus === 'aprovado';
  const blockedByCandidatura = isMissaoEvent && requiresCandidatura && !candidaturaAprovada;

  return (
    <Card style={styles.joinCard}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="account-plus-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.sectionTitle}>{t('missoes.join.section_title')}</Text>
      </View>

      {blockedByCandidatura && (
        <View style={styles.requestStatusBox}>
          <Text style={styles.requestStatusTitle}>
            {candidaturaStatus === null
              ? t('missoes.join.candidatura_required_title')
              : t('missoes.join.candidatura_pending_title')}
          </Text>
          <Text style={styles.requestStatusText}>
            {candidaturaStatus === null
              ? t('missoes.join.candidatura_required_body')
              : t('missoes.join.candidatura_pending_body')}
          </Text>
        </View>
      )}

      {!blockedByCandidatura && request && (
        <View style={styles.requestStatusBox}>
          <Text style={styles.requestStatusTitle}>{t('missoes.join.current_status', { status: request.status })}</Text>
          {!!request.equipe_nome && (
            <Text style={styles.requestStatusText}>{t('missoes.join.requested_team', { team: request.equipe_nome })}</Text>
          )}
          {!!request.turno_nome && (
            <Text style={styles.requestStatusText}>{t('missoes.join.requested_shift', { shift: request.turno_nome })}</Text>
          )}
          {!!request.observacoes && (
            <Text style={styles.requestStatusText}>{t('missoes.join.observations', { notes: request.observacoes })}</Text>
          )}
        </View>
      )}

      {!blockedByCandidatura && (
        <>
          <Text style={styles.joinLabel}>{t('missoes.join.desired_team')}</Text>
          <View style={styles.choiceList}>
            {equipes.map((equipe) => (
              <TouchableOpacity
                key={equipe.id}
                onPress={() => onEquipeSelect(selectedEquipeId === equipe.id ? null : equipe.id)}
                style={[
                  styles.choiceChip,
                  selectedEquipeId === equipe.id && styles.choiceChipActive,
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.choiceChipText,
                  selectedEquipeId === equipe.id && styles.choiceChipTextActive,
                ]}>
                  {equipe.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {!!turnos.length && (
            <>
              <Text style={styles.joinLabel}>{t('missoes.join.desired_shift')}</Text>
              <View style={styles.choiceList}>
                {turnos.map((turno) => (
                  <TouchableOpacity
                    key={turno.id}
                    onPress={() => onTurnoSelect(selectedTurnoId === turno.id ? null : turno.id)}
                    style={[
                      styles.choiceChip,
                      selectedTurnoId === turno.id && styles.choiceChipActive,
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.choiceChipText,
                      selectedTurnoId === turno.id && styles.choiceChipTextActive,
                    ]}>
                      {turno.nome}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Input
            label={t('missoes.join.observations_label')}
            placeholder={t('missoes.join.observations_placeholder')}
            value={observacoes}
            onChangeText={onObservacoesChange}
            multiline
            numberOfLines={3}
            containerStyle={styles.noteInput}
          />

          <Button
            label={hasPendingRequest ? t('missoes.join.update_request_cta') : t('missoes.join.submit_request_cta')}
            onPress={onSubmit}
            loading={loading}
            fullWidth
          />
        </>
      )}
    </Card>
  );
}
