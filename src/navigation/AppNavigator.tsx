import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  useAuthStore,
  canAccessPeopleArea,
  canAccessFire,
  canAccessHakuna,
  canAccessLoja,
  canAccessProntidao,
  isPortariaOnlyUser,
  hasRole,
} from '@/store/auth.store';
import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { useOperationalContext } from '@/hooks/useOperationalContext';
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

// Prontidão (mission candidatura flow)
import { ProntidaoNavigator } from '@/navigation/ProntidaoNavigator';

const Tab = createBottomTabNavigator();

export function AppNavigator() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const hasPeopleArea = canAccessPeopleArea(user);
  const hasFire = canAccessFire(user);
  const hasHakuna = canAccessHakuna(user);
  const hasLoja = canAccessLoja(user);
  const hasProntidao = canAccessProntidao(user);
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

  const { eventoAtivo, eventosDisponiveis, checkinFuncao, checkinEstado, alocacoes } = useOperationalContext({
    withNotifications: hasPeopleArea,
    withCheckinState: hasPeopleArea,
    withAllocations: hasPeopleArea,
  });
  const isFire = eventoAtivo?.tipo === 'fire';
  const isManager = hasRole(user, 'superadmin') || hasRole(user, 'admin');
  const isFireManager = hasRole(user, 'superadmin') || hasRole(user, 'admin_fire');
  const isCheckedIn = checkinEstado === 'IN';
  const isFireParticipante = isFire && checkinFuncao === 'participante' && isCheckedIn;
  const hasEquipe = !!(alocacoes?.alocacoes?.some(a => a.equipe_id != null));
  const showMissoes = isManager || (isCheckedIn && !isFireParticipante) || hasEquipe;
  const showFire = isFireManager || (hasRole(user, 'fire') && isCheckedIn && isFire);
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: hasPeopleArea && eventosDisponiveis.length > 0,
  });
  const notifBadge = hasPeopleArea ? missionEventAlerts.badge : undefined;
  if (isPortariaOnly) {
    return (
      <Tab.Navigator screenOptions={sharedScreenOptions}>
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
            tabBarLabel: t('nav.shop'),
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
          tabBarButton: () => null,
        }}
      />
      {showFire && (
        <Tab.Screen
          name="Fire"
          component={FireScreen}
          options={{
            tabBarLabel: t('nav.fire'),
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
      {hasProntidao && (
        <Tab.Screen
          name="Prontidao"
          component={ProntidaoNavigator}
          options={{
            tabBarLabel: t('nav.prontidao'),
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="earth" color={color} size={size} />
            ),
          }}
        />
      )}
    </Tab.Navigator>
  );
}
