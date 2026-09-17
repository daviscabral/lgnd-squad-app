import React from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { MissionNotification } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { colors } from '@/theme/colors';
import { missoesStyles as styles } from './missoes.styles';
import { formatMissionMessageDateTime } from './missoes.utils';

export function MissionNotificationCard({
  notification,
  onPress,
  onDelete,
}: {
  notification: MissionNotification;
  onPress: () => void;
  onDelete: (notificationId: number) => void;
}) {
  const { t } = useTranslation();
  const [detailVisible, setDetailVisible] = React.useState(false);
  const isUnread = !notification.lido_em;
  const sentAtLabel = formatMissionMessageDateTime(notification.created_at);

  const openDetail = () => {
    onPress();
    setDetailVisible(true);
  };

  const confirmDelete = () => {
    Alert.alert(
      t('missoes.notifications.delete_confirm_title'),
      t('missoes.notifications.delete_confirm_body'),
      [
        { text: t('missoes.card.cancel_cta'), style: 'cancel' },
        { text: t('missoes.notifications.delete_cta'), style: 'destructive', onPress: () => onDelete(notification.id) },
      ],
    );
  };

  return (
    <Card style={[
      styles.notificationCard,
      isUnread ? styles.notificationCardUnread : styles.notificationCardRead,
    ] as any}>
      <View style={styles.notifRow}>
        <TouchableOpacity activeOpacity={0.85} onPress={openDetail} style={styles.notifRowMain}>
          <View style={isUnread ? styles.notifUnreadDot : styles.notifDotPlaceholder} />
          <View style={styles.notifContent}>
            <View style={styles.notifTopRow}>
              <Text style={[styles.notifTitle, !isUnread && styles.notifTitleRead]} numberOfLines={1}>
                {notification.titulo}
              </Text>
              {!!sentAtLabel && <Text style={styles.notifTimestamp}>{sentAtLabel}</Text>}
            </View>
            <Text style={[styles.notifPreview, !isUnread && styles.notifPreviewRead]} numberOfLines={1}>
              {notification.mensagem}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.notifDeleteButton}
          activeOpacity={0.7}
          onPress={confirmDelete}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.text.muted} />
        </TouchableOpacity>
      </View>

      <BottomSheet visible={detailVisible} onClose={() => setDetailVisible(false)} title={notification.titulo}>
        {(!!notification.usuario_nome || !!notification.equipe_nome) && (
          <Text style={styles.notifMeta}>
            {notification.usuario_nome
              ? t('missoes.notifications.to_user', { name: notification.usuario_nome })
              : t('missoes.notifications.to_team', { team: notification.equipe_nome })}
          </Text>
        )}
        <Text style={styles.summaryBody}>{notification.mensagem}</Text>
        {!!sentAtLabel && (
          <Text style={styles.notifTimestamp}>{t('missoes.notifications.sent_at', { date: sentAtLabel })}</Text>
        )}
      </BottomSheet>
    </Card>
  );
}
