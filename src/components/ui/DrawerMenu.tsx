import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthStore } from '@/store/auth.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { timezoneLabel } from '@/screens/configuracoes/ConfiguracoesScreen';

const DRAWER_WIDTH = 290;
const ANIM_DURATION = 230;

export function DrawerMenu({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuthStore();

  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: ANIM_DURATION,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -DRAWER_WIDTH,
        duration: ANIM_DURATION,
        useNativeDriver: true,
      }).start(() => setModalVisible(false));
    }
  }, [visible, slideAnim]);

  function goToConfiguracoes() {
    onClose();
    setTimeout(() => navigation.navigate('Configuracoes' as never), ANIM_DURATION);
  }

  async function handleLogout() {
    onClose();
    await logout();
  }

  const tz = user?.timezone ?? 'America/Sao_Paulo';

  return (
    <Modal
      transparent
      visible={modalVisible}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View
          style={[styles.drawer, { transform: [{ translateX: slideAnim }] }]}
        >
          {/* stop touch events from closing the drawer when tapping inside */}
          <Pressable style={{ flex: 1 }} onPress={(e) => e.stopPropagation()}>

            {/* Header com info do usuário */}
            <View style={[styles.header, { paddingTop: insets.top + spacing.lg }]}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarLetter}>
                  {(user?.nome ?? 'U')[0].toUpperCase()}
                </Text>
              </View>
              <Text style={styles.userName} numberOfLines={1}>{user?.nome ?? ''}</Text>
              <Text style={styles.userRole} numberOfLines={1}>{user?.email ?? ''}</Text>
            </View>

            {/* Timezone */}
            <View style={styles.tzRow}>
              <MaterialCommunityIcons name="clock-outline" size={15} color={colors.text.muted} />
              <Text style={styles.tzText}>{timezoneLabel(tz)}</Text>
            </View>

            <View style={styles.divider} />

            {/* Configurações */}
            <TouchableOpacity style={styles.menuItem} onPress={goToConfiguracoes} activeOpacity={0.7}>
              <MaterialCommunityIcons name="cog-outline" size={20} color={colors.text.primary} />
              <Text style={styles.menuItemText}>Configurações</Text>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} style={{ marginLeft: 'auto' }} />
            </TouchableOpacity>

            <View style={styles.spacer} />

            {/* Logout */}
            <TouchableOpacity
              style={[styles.menuItem, styles.logoutItem, { paddingBottom: insets.bottom + spacing.md }]}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="logout" size={20} color={colors.brand.primary} />
              <Text style={styles.logoutText}>Sair</Text>
            </TouchableOpacity>

          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    flexDirection: 'row',
  },
  drawer: {
    width: DRAWER_WIDTH,
    backgroundColor: colors.background.surface,
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarLetter: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  userName: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  userRole: {
    color: colors.text.muted,
    fontSize: 12,
  },
  tzRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  tzText: {
    color: colors.text.muted,
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  menuItemText: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '500',
  },
  spacer: {
    flex: 1,
  },
  logoutItem: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  logoutText: {
    color: colors.brand.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
