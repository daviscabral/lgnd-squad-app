import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  useAuthStore,
  canAccessPeopleArea,
  canAccessFire,
  canAccessHakuna,
  canAccessLoja,
  isPortariaOnlyUser,
  hasRole,
} from '@/store/auth.store';
import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { fireService } from '@/services/fire.service';
import { colors } from '@/theme/colors';

// People screens
import { HomeScreen }          from '@/screens/pessoas/HomeScreen';
import { CheckinScreen }       from '@/screens/pessoas/CheckinScreen';
import { MissoesScreen }       from '@/screens/pessoas/MissoesScreen';
import { PerfilScreen }        from '@/screens/pessoas/PerfilScreen';
import { LojaScreen } from '@/screens/loja/LojaScreen';

// Portaria screens
import { ScanScreen }   from '@/screens/portaria/ScanScreen';
import { ManualScreen } from '@/screens/portaria/ManualScreen';

// Fire screens
import { FireScreen } from '@/screens/fire/FireScreen';

// Hakuna screens
import { HakunaNavigator } from '@/navigation/HakunaNavigator';

const Tab = createBottomTabNavigator();

export function AppNavigator() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const hasPeopleArea = canAccessPeopleArea(user);
  const hasFire = canAccessFire(user);
  const hasHakuna = canAccessHakuna(user);
  const hasLoja = canAccessLoja(user);
  const isPortariaOnly = isPortariaOnlyUser(user);
  const isIos = Platform.OS === 'ios';
  const tabBarBottomPadding = Math.max(insets.bottom, isIos ? 10 : 8);
  const tabBarHeight = (isIos ? 58 : 62) + tabBarBottomPadding;
  const tabBarStyle = {
    backgroundColor: colors.background.surface,
    borderTopColor: 'rgba(255,255,255,0.08)',
    borderTopWidth: 1,
    paddingTop: isIos ? 10 : 8,
    paddingBottom: tabBarBottomPadding,
    paddingHorizontal: isIos ? 14 : 8,
    height: tabBarHeight,
  } as const;
  const tabBarLabelStyle = {
    fontSize: 11,
    fontWeight: '600' as const,
    marginBottom: isIos ? 0 : 2,
  };
  const sharedScreenOptions = {
    headerShown: false,
    tabBarStyle,
    tabBarLabelStyle,
    tabBarItemStyle: {
      paddingVertical: 2,
    },
    tabBarActiveTintColor: colors.brand.primary,
    tabBarInactiveTintColor: colors.text.muted,
    tabBarHideOnKeyboard: true,
    tabBarIconStyle: {
      marginTop: isIos ? 2 : 0,
    },
  } as const;

  const { eventoAtivo, eventosDisponiveis, checkinFuncao, checkinEstado } = useOperationalContext({
    withNotifications: hasPeopleArea,
    withCheckinState: hasPeopleArea,
  });
  const isFire = eventoAtivo?.tipo === 'fire';
  const isManager = hasRole(user, 'superadmin') || hasRole(user, 'admin');
  const isFireManager = hasRole(user, 'superadmin') || hasRole(user, 'admin_fire');
  const isCheckedIn = checkinEstado === 'IN';
  const isFireParticipante = isFire && checkinFuncao === 'participante' && isCheckedIn;
  const showMissoes = isManager || (isCheckedIn && !isFireParticipante);
  const fireParticipantAccessQuery = useQuery({
    queryKey: ['fire', 'tab-access', eventoAtivo?.id],
    queryFn: () => fireService.exercicio(),
    enabled: !!user && !isFireManager && hasRole(user, 'fire') && isCheckedIn && isFire,
    staleTime: 30_000,
    retry: false,
  });
  const showFire = isFireManager || (
    hasRole(user, 'fire')
    && isCheckedIn
    && isFire
    && !!fireParticipantAccessQuery.data?.squad
    && fireParticipantAccessQuery.data?.exercicio?.status === 'ativo'
  );
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: hasPeopleArea && eventosDisponiveis.length > 0,
  });
  const notifBadge = hasPeopleArea ? missionEventAlerts.badge : undefined;
  const fireNotificationsQuery = useQuery({
    queryKey: ['fire', 'notificacoes', 'badge'],
    queryFn: fireService.notificacoes,
    enabled: hasFire && showFire,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const fireBadge = hasFire && (fireNotificationsQuery.data?.unread_count ?? 0) > 0
    ? String(fireNotificationsQuery.data?.unread_count ?? 0)
    : undefined;

  if (isPortariaOnly) {
    return (
      <Tab.Navigator
        screenOptions={sharedScreenOptions}
      >
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            tabBarLabel: t('nav.scan'),
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="qrcode-scan" color={color} size={size} />
            ),
          }}
        />
        <Tab.Screen
          name="Manual"
          component={ManualScreen}
          options={{
            tabBarLabel: t('nav.manual_search'),
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="account-search" color={color} size={size} />
            ),
          }}
        />
      </Tab.Navigator>
    );
  }

  // Default: area comum de pessoas (admin also uses this for now)
  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={sharedScreenOptions}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('nav.credential'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="shield-account" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Checkin"
        component={CheckinScreen}
        options={{
          tabBarLabel: t('nav.checkin'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="map-marker-check" color={color} size={size} />
          ),
        }}
      />
      {showMissoes && (
        <Tab.Screen
          name="Missoes"
          component={MissoesScreen}
          options={{
            tabBarLabel: t('nav.missions'),
            tabBarBadge: notifBadge,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="flag-variant" color={color} size={size} />
            ),
          }}
        />
      )}
      {hasLoja && (
        <Tab.Screen
          name="Loja"
          component={LojaScreen}
          options={{
            tabBarLabel: 'Loja',
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="shopping" color={color} size={size} />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Cadastro"
        component={PerfilScreen}
        options={{
          tabBarLabel: t('nav.profile'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-details" color={color} size={size} />
          ),
        }}
      />
      {showFire && (
        <Tab.Screen
          name="Fire"
          component={FireScreen}
          options={{
            tabBarLabel: t('nav.fire'),
            tabBarBadge: fireBadge,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="fire" color={color} size={size} />
            ),
          }}
        />
      )}
      {hasHakuna && (
        <Tab.Screen
          name="Hakuna"
          component={HakunaNavigator}
          options={{
            tabBarLabel: 'Hakuna',
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="medical-bag" color={color} size={size} />
            ),
          }}
        />
      )}
    </Tab.Navigator>
  );
}
