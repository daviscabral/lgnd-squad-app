import React, { useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { EventSelector } from '@/components/ui/EventSelector';
import { API_URL } from '@/config/api';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/auth.store';
import { Evento, useEventoStore } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';
import { timezoneLabel } from '@/screens/configuracoes/ConfiguracoesScreen';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

const DRAWER_WIDTH = 300;

interface FloatingOperationalHeaderProps {
  eventoAtivo?: Evento | null;
  eventosDisponiveis?: Evento[];
  onSelectEvento?: (evento: Evento) => void;
  missionAlertBadge?: string;
  missionAlertLabelByEventId?: Record<number, string | null | undefined>;
  /** Kept for API compatibility — no longer rendered in the header bar. */
  title?: string;
  leftAction?: 'menu' | 'back' | 'none';
  onLeftPress?: () => void;
  showLogoutButton?: boolean;
}

function resolvePhotoUrl(path: string | undefined): string | null {
  const raw = (path ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const baseUrl = API_URL.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
}

function userInitials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function FloatingOperationalHeader({
  missionAlertLabelByEventId,
  leftAction = 'menu',
  onLeftPress,
  showLogoutButton = true,
}: FloatingOperationalHeaderProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const eventoAtivo = useEventoStore((state) => state.eventoAtivo);
  const eventosDisponiveis = useEventoStore((state) => state.eventosDisponiveis);
  const setEventoAtivo = useEventoStore((state) => state.setEventoAtivo);
  const navigation = useNavigation<any>();

  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerAnim = useRef(new Animated.Value(0)).current;

  const photoUrl = resolvePhotoUrl(user?.foto);

  const overlayOpacity = drawerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const panelTranslateX = drawerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-DRAWER_WIDTH, 0],
  });

  const openDrawer = () => {
    setDrawerVisible(true);
    Animated.spring(drawerAnim, {
      toValue: 1,
      useNativeDriver: true,
      damping: 22,
      stiffness: 220,
    }).start();
  };

  const closeDrawer = (onDone?: () => void) => {
    Animated.spring(drawerAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 22,
      stiffness: 220,
    }).start(() => {
      setDrawerVisible(false);
      onDone?.();
    });
  };

  const handleLogout = () => {
    Alert.alert(
      t('profile.logout_title'),
      t('profile.logout_message'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.logout_confirm'),
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/auth/logout');
            } catch {
              // segue mesmo se falhar
            }
            await logout();
          },
        },
      ],
    );
  };

  const handlePerfil = () => {
    closeDrawer(() => navigation.navigate('Cadastro'));
  };

  const handleConfiguracoes = () => {
    closeDrawer(() => navigation.navigate('Configuracoes' as never));
  };

  const handleDocumentos = () => {
    closeDrawer(() => navigation.navigate('MeusDocumentos' as never));
  };

  const handleLeftAction = () => {
    if (leftAction === 'menu') {
      openDrawer();
      return;
    }
    if (leftAction === 'back') {
      if (onLeftPress) {
        onLeftPress();
        return;
      }
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    }
  };

  return (
    <>
      <View
        style={[
          styles.wrap,
          {
            paddingTop: insets.top,
            minHeight:
              insets.top +
              FLOATING_OPERATIONAL_HEADER_HEIGHT +
              (isOffline ? FLOATING_OPERATIONAL_HEADER_OFFLINE_BANNER_HEIGHT : 0),
          },
        ]}
      >
        {isOffline && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText}>{t('drawer.offline')}</Text>
          </View>
        )}
        <View style={styles.bar}>
          {leftAction === 'none' ? (
            <View style={styles.iconPlaceholder} />
          ) : (
            <TouchableOpacity onPress={handleLeftAction} style={styles.iconBtn} activeOpacity={0.8}>
              <View style={styles.iconBtnInner}>
                <MaterialCommunityIcons
                  name={leftAction === 'back' ? 'arrow-left' : 'menu'}
                  size={22}
                  color={colors.text.primary}
                />
              </View>
            </TouchableOpacity>
          )}

          <Image
            source={require('../../../assets/logo-header.png')}
            style={styles.logo}
            resizeMode="contain"
          />

          {showLogoutButton ? (
            <TouchableOpacity onPress={handleLogout} style={styles.iconBtn} activeOpacity={0.8}>
              <View style={styles.iconBtnInner}>
                <MaterialCommunityIcons name="logout" size={22} color={colors.text.primary} />
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.iconPlaceholder} />
          )}
        </View>
      </View>

      <Modal
        visible={leftAction === 'menu' && drawerVisible}
        transparent
        animationType="none"
        onRequestClose={() => closeDrawer()}
      >
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
          {/* Backdrop */}
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.drawerBackdrop, { opacity: overlayOpacity }]}
            pointerEvents="none"
          />

          {/* Panel */}
          <Animated.View
            style={[
              styles.drawerPanel,
              { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.lg },
              { transform: [{ translateX: panelTranslateX }] },
            ]}
          >

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.drawerInner}
              showsVerticalScrollIndicator={false}
            >
              {/* User info */}
              <View style={styles.drawerUserSection}>
                {photoUrl ? (
                  <Image
                    source={{ uri: photoUrl }}
                    style={styles.drawerAvatar}
                    onError={() => { /* falls through to initials on next render */ }}
                  />
                ) : (
                  <View style={styles.drawerAvatarFallback}>
                    <Text style={styles.drawerAvatarInitials}>
                      {userInitials(user?.nome ?? '')}
                    </Text>
                  </View>
                )}
                <Text style={styles.drawerUserName} numberOfLines={2}>
                  {user?.nome ?? ''}
                </Text>
                {!!user?.numero_legendario && (
                  <Text style={styles.drawerUserMeta}>Lendário #{user.numero_legendario}</Text>
                )}
                {!!user?.numero_squad && (
                  <Text style={styles.drawerUserMeta}>Squad #{user.numero_squad}</Text>
                )}
                <View style={styles.drawerTimezoneRow}>
                  <MaterialCommunityIcons name="clock-outline" size={13} color={colors.text.muted} />
                  <Text style={styles.drawerTimezoneText}>
                    {timezoneLabel(user?.timezone ?? 'America/Sao_Paulo')}
                  </Text>
                </View>
              </View>

              {/* Missão ativa */}
              <View style={styles.drawerSection}>
                  <Text style={styles.drawerSectionLabel}>{t('drawer.active_mission')}</Text>
                  <EventSelector
                    events={eventosDisponiveis}
                    selectedEventId={eventoAtivo?.id ?? null}
                    onSelect={(evt) => {
                      setEventoAtivo(evt);
                      closeDrawer();
                    }}
                    compact
                    compactPlaceholder={t('drawer.no_active_mission')}
                    alertLabelByEventId={missionAlertLabelByEventId}
                  />
                </View>

              {/* Menu items */}
              <View style={styles.drawerMenu}>
                <TouchableOpacity
                  style={styles.drawerMenuItem}
                  onPress={handlePerfil}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons
                    name="account-details"
                    size={20}
                    color={colors.text.secondary}
                  />
                  <Text style={styles.drawerMenuItemText}>{t('profile.title')}</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={18}
                    color={colors.text.muted}
                    style={{ marginLeft: 'auto' }}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.drawerMenuItem}
                  onPress={handleDocumentos}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons
                    name="file-document-outline"
                    size={20}
                    color={colors.text.secondary}
                  />
                  <Text style={styles.drawerMenuItemText}>{t('documentos.title')}</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={18}
                    color={colors.text.muted}
                    style={{ marginLeft: 'auto' }}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.drawerMenuItem}
                  onPress={handleConfiguracoes}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons
                    name="cog-outline"
                    size={20}
                    color={colors.text.secondary}
                  />
                  <Text style={styles.drawerMenuItemText}>{t('settings.title')}</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={18}
                    color={colors.text.muted}
                    style={{ marginLeft: 'auto' }}
                  />
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.drawerClose}
              onPress={() => closeDrawer()}
              activeOpacity={0.75}
            >
              <MaterialCommunityIcons name="close" size={16} color={colors.text.muted} />
              <Text style={styles.drawerCloseText}>{t('common.close')}</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Pressable area to close (right of panel) */}
          <Pressable style={{ flex: 1 }} onPress={() => closeDrawer()} />
        </View>
      </Modal>
    </>
  );
}

export const FLOATING_OPERATIONAL_HEADER_HEIGHT = 56;
export const FLOATING_OPERATIONAL_HEADER_OFFLINE_BANNER_HEIGHT = 24;

export function useFloatingOperationalHeaderOffset(extraOffset = 0) {
  const insets = useSafeAreaInsets();
  const isOffline = useNetworkStore((state) => state.isOffline);

  return (
    insets.top +
    FLOATING_OPERATIONAL_HEADER_HEIGHT +
    (isOffline ? FLOATING_OPERATIONAL_HEADER_OFFLINE_BANNER_HEIGHT : 0) +
    extraOffset
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: colors.background.elevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  offlineBanner: {
    backgroundColor: '#B3261E',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: FLOATING_OPERATIONAL_HEADER_OFFLINE_BANNER_HEIGHT,
    paddingHorizontal: spacing.md,
  },
  offlineBannerText: {
    color: '#FFF5F5',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: FLOATING_OPERATIONAL_HEADER_HEIGHT,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPlaceholder: {
    width: 44,
    height: 44,
  },
  iconBtnInner: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    flex: 1,
    height: 34,
    marginHorizontal: spacing.sm,
  },
  // Drawer
  drawerBackdrop: {
    backgroundColor: '#000',
  },
  drawerPanel: {
    width: DRAWER_WIDTH,
    backgroundColor: colors.background.primary,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  drawerInner: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.lg,
  },
  drawerUserSection: {
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  drawerAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: spacing.sm,
    backgroundColor: colors.background.surface,
  },
  drawerAvatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: spacing.sm,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  drawerAvatarInitials: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '700',
  },
  drawerUserName: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  drawerUserMeta: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  drawerTimezoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
  },
  drawerTimezoneText: {
    color: colors.text.muted,
    fontSize: 12,
  },
  drawerSection: {
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  drawerSectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.4,
  },
  drawerMenu: {
    gap: spacing.xs,
  },
  drawerMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: 0,
    gap: spacing.md,
  },
  drawerMenuItemText: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '500',
  },
  drawerClose: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  drawerCloseText: {
    color: colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
});
