import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Alocacao, AlocacoesResponse } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { MissionPanel } from './missoes.types';
import { AlocacaoCard } from './AlocacaoCard';

export function OverviewPanel({
  isLoading,
  isOperationalEventActive,
  data,
  hasEventoAtivo,
  incompleteMissionCount,
  overviewMetrics,
  urgentMissionCount,
  urgentOverviewParts,
  canManage,
  onSelectPanel,
  onOpenKanban,
}: {
  isLoading: boolean;
  isOperationalEventActive: boolean;
  data: AlocacoesResponse | null | undefined;
  hasEventoAtivo: boolean;
  incompleteMissionCount: number;
  overviewMetrics: Array<{ value: string; label: string; urgent: boolean }>;
  urgentMissionCount: number;
  urgentOverviewParts: string[];
  canManage: boolean;
  onSelectPanel: (panel: MissionPanel) => void;
  onOpenKanban: () => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      {!isLoading && isOperationalEventActive && data?.alocacoes.map((aloc: Alocacao, idx: number) => (
        <AlocacaoCard key={idx} alocacao={aloc} eventoNome={data.evento?.nome} />
      ))}

      {!isLoading && hasEventoAtivo && isOperationalEventActive && data && data.alocacoes.length > 0 && (
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('missoes.overview.summary_title')}</Text>
          <View style={styles.summaryGrid}>
            {overviewMetrics.map((metric) => (
              <View key={metric.label} style={styles.summaryMetric}>
                <Text style={[styles.summaryMetricValue, metric.urgent && styles.summaryMetricValueUrgent]}>{metric.value}</Text>
                <Text style={styles.summaryMetricLabel}>{metric.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      {!isLoading && hasEventoAtivo && isOperationalEventActive && data && data.alocacoes.length > 0 && incompleteMissionCount === 0 && (
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('missoes.overview.no_active_missions_title')}</Text>
          <Text style={styles.summaryBody}>
            {t('missoes.overview.no_active_missions_body')}
          </Text>
        </Card>
      )}

      {isOperationalEventActive && urgentMissionCount > 0 && (
        <Card style={styles.urgentSummaryCard}>
          <View style={styles.urgentSummaryHeader}>
            <MaterialCommunityIcons name="alert-octagon-outline" size={18} color={colors.status.critical} />
            <Text style={styles.urgentSummaryTitle}>{t('missoes.overview.urgent_title')}</Text>
          </View>
          <Text style={styles.urgentSummaryBody}>
            {urgentOverviewParts.join(', ').replace(/,([^,]*)$/, ` ${t('missoes.overview.and_conjunction')}$1`)}.
          </Text>
          <TouchableOpacity style={styles.urgentSummaryAction} activeOpacity={0.85} onPress={() => onSelectPanel('tasks')}>
            <Text style={styles.urgentSummaryActionText}>{t('missoes.overview.open_urgent_tasks_cta')}</Text>
          </TouchableOpacity>
        </Card>
      )}

      {isOperationalEventActive && canManage && (
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('missoes.overview.management_title')}</Text>
          <Text style={styles.summaryBody}>
            {t('missoes.overview.management_body')}
          </Text>
          <View style={styles.managementEntryList}>
            <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => onSelectPanel('manage-team')}>
              <View style={styles.managementEntryIcon}>
                <MaterialCommunityIcons name="account-group-outline" size={18} color={colors.brand.primary} />
              </View>
              <View style={styles.managementEntryContent}>
                <Text style={styles.managementEntryTitle}>{t('missoes.overview.entry_team_title')}</Text>
                <Text style={styles.managementEntryBody}>{t('missoes.overview.entry_team_body')}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => onSelectPanel('manage-messages')}>
              <View style={styles.managementEntryIcon}>
                <MaterialCommunityIcons name="message-text-outline" size={18} color={colors.brand.primary} />
              </View>
              <View style={styles.managementEntryContent}>
                <Text style={styles.managementEntryTitle}>{t('missoes.overview.entry_messages_title')}</Text>
                <Text style={styles.managementEntryBody}>{t('missoes.overview.entry_messages_body')}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={() => onSelectPanel('manage-missions')}>
              <View style={styles.managementEntryIcon}>
                <MaterialCommunityIcons name="clipboard-edit-outline" size={18} color={colors.brand.primary} />
              </View>
              <View style={styles.managementEntryContent}>
                <Text style={styles.managementEntryTitle}>{t('missoes.overview.entry_missions_title')}</Text>
                <Text style={styles.managementEntryBody}>{t('missoes.overview.entry_missions_body')}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.managementEntryCard} activeOpacity={0.85} onPress={onOpenKanban}>
              <View style={styles.managementEntryIcon}>
                <MaterialCommunityIcons name="view-column-outline" size={18} color={colors.brand.primary} />
              </View>
              <View style={styles.managementEntryContent}>
                <Text style={styles.managementEntryTitle}>{t('missoes.overview.entry_kanban_title')}</Text>
                <Text style={styles.managementEntryBody}>{t('missoes.overview.entry_kanban_body')}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} />
            </TouchableOpacity>
          </View>
        </Card>
      )}
    </>
  );
}
