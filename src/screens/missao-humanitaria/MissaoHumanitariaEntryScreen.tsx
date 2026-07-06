import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/auth.store';
import { useEventoStore } from '@/store/evento.store';
import { useProntidaoIntentStore } from '@/store/prontidao-intent.store';
import { useMinhaCandidatura, useMissaoVagas } from '@/hooks/useProntidao';
import { type ProntidaoStackParamList } from '@/navigation/ProntidaoNavigator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';

// Legacy Venezuela evento ID — used as fallback when screen is opened
// outside the ProntidaoNavigator flow (e.g. standalone MissaoHumanitariaNavigator).
const VENEZUELA_EVENTO_ID = 16;

type EntryRoute = RouteProp<ProntidaoStackParamList, 'MissaoEntry'>;

export function MissaoHumanitariaEntryScreen(): React.JSX.Element {
  const navigation = useNavigation<any>();
  const route = useRoute<EntryRoute>();
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const setPendingAuthIntent = useProntidaoIntentStore((state) => state.setPendingAuthIntent);
  const eventosDisponiveis = useEventoStore((state) => state.eventosDisponiveis);
  const setEventoAtivo = useEventoStore((state) => state.setEventoAtivo);
  const isLoggedIn = !!user;

  const eventoId     = route.params?.eventoId ?? VENEZUELA_EVENTO_ID;
  const missaoNome   = route.params?.missaoNome;
  // Default to true so the legacy Venezuela flow keeps showing all international fields
  const internacional = route.params?.internacional ?? true;
  // Backward-compat fallback: older API versions don't return tem_vagas, treat as true
  const temVagas = route.params?.temVagas ?? true;

  const { data: vagas, isLoading } = useMissaoVagas(eventoId);
  const { data: candidatura } = useMinhaCandidatura(eventoId);

  const hasCandidatura = isLoggedIn && candidatura != null;
  const selectedMissionIntent = {
    eventoId,
    internacional,
    missaoNome,
    temVagas,
  };

  const handleLoginRequired = React.useCallback(() => {
    setPendingAuthIntent(selectedMissionIntent);
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('Auth' as never, { screen: 'Login' } as never);
    }
  }, [navigation, selectedMissionIntent, setPendingAuthIntent]);

  const handleOpenCheckin = React.useCallback(async () => {
    const targetEvento = eventosDisponiveis.find((e) => e.id === eventoId);

    if (targetEvento) {
      try {
        await setEventoAtivo(targetEvento);
      } catch {
        // SecureStore failure is non-fatal — proceed to Checkin with current active event
      }
    }

    navigation.navigate('Checkin');
  }, [eventoId, eventosDisponiveis, navigation, setEventoAtivo]);

  // MissaoVaga exposes capacidade and ocupacao; derive available slots inline.
  const totalVagas = vagas?.reduce((sum, v) => sum + Math.max(0, v.capacidade - v.ocupacao), 0) ?? 0;

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('prontidao.entry.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{t('prontidao.entry.title')}</Text>
          <Text style={styles.heroSubtitle}>{t('prontidao.entry.hero_subtitle')}</Text>
        </View>

        <View style={styles.card}>
          {missaoNome && (
            <Text style={styles.cardTitle}>{missaoNome}</Text>
          )}
          {temVagas && !isLoading && (
            <Text style={styles.vagasText}>
              {totalVagas > 0
                ? t('prontidao.entry.vagas_available', { count: totalVagas })
                : t('prontidao.entry.slots_exhausted')}
            </Text>
          )}
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoTitle}>{t('prontidao.entry.section_what')}</Text>
          <Text style={styles.infoText}>{t('prontidao.entry.what_body')}</Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoTitle}>{t('prontidao.entry.section_who')}</Text>
          <Text style={styles.infoText}>{t('prontidao.entry.who_body')}</Text>
        </View>

        <View style={styles.actions}>
          {!temVagas ? (
            <>
              <Text style={styles.openCheckinInfo}>
                {t('prontidao.entry.no_vagas_info')}
              </Text>
              <Button
                label={isLoggedIn ? t('prontidao.entry.open_checkin_cta') : t('prontidao.identification.login_cta')}
                onPress={() => {
                  if (isLoggedIn) {
                    void handleOpenCheckin();
                    return;
                  }
                  handleLoginRequired();
                }}
                variant="primary"
                fullWidth
              />
            </>
          ) : hasCandidatura ? (
            <>
              <Button
                label={t('prontidao.status.title')}
                onPress={() =>
                  navigation.navigate('MissaoStatus', {
                    eventoId,
                    internacional,
                    missaoNome,
                  })
                }
                variant="primary"
                fullWidth
              />
              <Button
                label={t('prontidao.status.edit_cta')}
                onPress={() =>
                  navigation.navigate('MissaoForm', {
                    step: 1,
                    eventoId,
                    internacional,
                  })
                }
                variant="secondary"
                fullWidth
              />
            </>
          ) : isLoggedIn ? (
            <Button
              label={t('prontidao.status.start_cta')}
              onPress={() =>
                navigation.navigate('MissaoForm', {
                  step: 1,
                  eventoId,
                  internacional,
                })
              }
              variant="primary"
              fullWidth
            />
          ) : (
            <Button
              label={t('prontidao.status.start_cta')}
              onPress={() =>
                navigation.navigate('MissaoIdentificacao', {
                  eventoId,
                  internacional,
                })
              }
              variant="primary"
              fullWidth
            />
          )}
        </View>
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
    gap: spacing.lg,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  heroTitle: {
    color: colors.text.primary,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 34,
  },
  heroSubtitle: {
    color: colors.text.secondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.background.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  cardTitle: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  cardMeta: {
    color: colors.text.secondary,
    fontSize: 13,
  },
  vagasText: {
    color: colors.status.active,
    fontSize: 13,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  infoBlock: {
    gap: spacing.xs,
  },
  infoTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  infoText: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 22,
  },
  actions: {
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  openCheckinInfo: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
});
