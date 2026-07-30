import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { MissionNotification } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { MissionNotificationCard } from './MissionNotificationCard';

export function MessagesPanel({
  isOperationalEventActive,
  hasMissionNotifications,
  visibleMissionNotifications,
  orderedMissionNotificationsCount,
  isOffline,
  onMarkRead,
  onDelete,
  onSeeMore,
}: {
  isOperationalEventActive: boolean;
  hasMissionNotifications: boolean;
  visibleMissionNotifications: MissionNotification[];
  orderedMissionNotificationsCount: number;
  isOffline: boolean;
  onMarkRead: (notificationId: number) => void;
  onDelete: (notificationId: number) => void;
  onSeeMore: () => void;
}) {
  const { t } = useTranslation();

  if (!isOperationalEventActive) {
    return null;
  }

  if (!hasMissionNotifications) {
    return (
      <Card style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>{t('missoes.messages.no_messages_title')}</Text>
        <Text style={styles.summaryBody}>
          {t('missoes.messages.no_messages_body')}
        </Text>
      </Card>
    );
  }

  return (
    <>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="bullhorn-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.sectionTitle}>{t('missoes.messages.section_title')}</Text>
      </View>
      {visibleMissionNotifications.map((notification) => (
        <MissionNotificationCard
          key={notification.id}
          notification={notification}
          onPress={() => {
            if (isOffline) {
              return;
            }
            if (!notification.lido_em) {
              onMarkRead(notification.id);
            }
          }}
          onDelete={onDelete}
        />
      ))}
      {orderedMissionNotificationsCount > visibleMissionNotifications.length && (
        <TouchableOpacity
          style={styles.seeMoreButton}
          activeOpacity={0.8}
          onPress={onSeeMore}
        >
          <Text style={styles.seeMoreButtonText}>
            {t('missoes.messages.see_more', { count: orderedMissionNotificationsCount - visibleMissionNotifications.length })}
          </Text>
        </TouchableOpacity>
      )}
    </>
  );
}
