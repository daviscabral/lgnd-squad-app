import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { useMissoes } from '@/hooks/useProntidao';
import { type Missao } from '@/services/prontidao.service';
import { type ProntidaoStackParamList } from '@/navigation/ProntidaoNavigator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';

type ProntidaoNav = NativeStackNavigationProp<ProntidaoStackParamList, 'ProntidaoMissoes'>;

// Color thresholds for the slots badge
const SLOTS_HIGH_THRESHOLD = 3;

function vagasBadgeColor(missao: Missao): string {
  if (!missao.tem_vagas) {
    return colors.status.active;
  }

  if (missao.vagas_disponiveis === 0) {
    return colors.status.critical;
  }

  if (missao.vagas_disponiveis <= SLOTS_HIGH_THRESHOLD) {
    return colors.status.standby;
  }

  return colors.status.active;
}

type MissaoCardProps = {
  missao: Missao;
  onPress: () => void;
};

function MissaoCard({ missao, onPress }: MissaoCardProps): React.JSX.Element {
  const { t } = useTranslation();
  const badgeColor = vagasBadgeColor(missao);

  const slotLabel = !missao.tem_vagas
    ? t('prontidao.missoes.open_checkin')
    : missao.vagas_disponiveis === 0
      ? t('prontidao.missoes.slots_full')
      : `${missao.vagas_disponiveis} ${t('prontidao.missoes.slots_available')}`;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{missao.nome}</Text>

        <View style={styles.badges}>
          {missao.internacional ? (
            <View style={styles.badgeInternacional}>
              <Text style={styles.badgeText}>
                {t('prontidao.missoes.international_badge')}
              </Text>
            </View>
          ) : (
            <View style={styles.badgeNacional}>
              <Text style={styles.badgeText}>
                {t('prontidao.missoes.national_badge')}
              </Text>
            </View>
          )}

          <View style={[styles.vagasBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.badgeText}>{slotLabel}</Text>
          </View>
        </View>
      </View>

      <Button
        label={t('prontidao.missoes.view_cta')}
        onPress={onPress}
        variant="primary"
        fullWidth
      />
    </View>
  );
}

export function ProntidaoMissoesScreen(): React.JSX.Element {
  const navigation = useNavigation<ProntidaoNav>();
  const { t } = useTranslation();
  const { data: missoes, isLoading, isError, refetch } = useMissoes();

  const handlePressMissao = (missao: Missao): void => {
    navigation.navigate('MissaoEntry', {
      eventoId: missao.id,
      internacional: missao.internacional,
      missaoNome: missao.nome,
      temVagas: missao.tem_vagas,
    });
  };

  const renderContent = (): React.JSX.Element => {
    if (isLoading) {
      return (
        <ActivityIndicator
          size="large"
          color={colors.brand.primary}
          style={styles.loader}
        />
      );
    }

    if (isError) {
      return (
        <View style={styles.stateBlock}>
          <Text style={styles.stateText}>
            {t('prontidao.missoes.error_loading')}
          </Text>

          <Button
            label={t('prontidao.missoes.retry')}
            onPress={() => { void refetch(); }}
            variant="secondary"
          />
        </View>
      );
    }

    const hasMissoes = missoes && missoes.length > 0;

    if (!hasMissoes) {
      return (
        <View style={styles.stateBlock}>
          <Text style={styles.stateText}>
            {t('prontidao.missoes.no_missions')}
          </Text>
        </View>
      );
    }

    return (
      <>
        {missoes.map((missao) => (
          <MissaoCard
            key={missao.id}
            missao={missao}
            onPress={() => handlePressMissao(missao)}
          />
        ))}
      </>
    );
  };

  const handleBack = (): void => {
    const parent = navigation.getParent();
    if (parent && parent.canGoBack()) {
      parent.goBack();
    } else {
      navigation.navigate('App' as any);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={t('prontidao.missoes.title')}
        onBack={handleBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>{t('prontidao.missoes.subtitle')}</Text>

        {renderContent()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  loader: {
    marginTop: spacing.xl,
  },
  stateBlock: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    gap: spacing.md,
  },
  stateText: {
    color: colors.text.secondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.background.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  cardHeader: {
    gap: spacing.sm,
  },
  cardTitle: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badgeInternacional: {
    backgroundColor: colors.brand.secondary,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeNacional: {
    backgroundColor: colors.background.elevated,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  vagasBadge: {
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    color: colors.text.primary,
    fontSize: 12,
    fontWeight: '600',
  },
});
