import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MissionNotification } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { missoesStyles as styles } from './missoes.styles';
import { formatMissionMessageDateTime } from './missoes.utils';

export function MissionNotificationCard({
  notification,
  onPress,
}: {
  notification: MissionNotification;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const isUnread = !notification.lido_em;
  const sentAtLabel = formatMissionMessageDateTime(notification.created_at);

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <Card style={[
        styles.notificationCard,
        isUnread ? styles.notificationCardUnread : styles.notificationCardRead,
      ] as any}>
        <View style={styles.notifTopRow}>
          <Text style={[styles.notifTitle, !isUnread && styles.notifTitleRead]}>
            {notification.titulo}
          </Text>
          <View style={[
            styles.statusBadge,
            isUnread ? styles.notificationUnread : styles.notificationRead,
          ]}>
            <Text style={styles.statusText}>
              {isUnread ? t('missoes.notifications.badge_new') : t('missoes.notifications.badge_read')}
            </Text>
          </View>
        </View>
        {(!!notification.usuario_nome || !!notification.equipe_nome) && (
          <Text style={styles.notifMeta}>
            {notification.usuario_nome
              ? t('missoes.notifications.to_user', { name: notification.usuario_nome })
              : t('missoes.notifications.to_team', { team: notification.equipe_nome })}
          </Text>
        )}
        <Text style={[styles.notifBody, !isUnread && styles.notifBodyRead]}>
          {notification.mensagem}
        </Text>
        {!!sentAtLabel && (
          <Text style={styles.notifTimestamp}>
            {t('missoes.notifications.sent_at', { date: sentAtLabel })}
          </Text>
        )}
      </Card>
    </TouchableOpacity>
  );
}
