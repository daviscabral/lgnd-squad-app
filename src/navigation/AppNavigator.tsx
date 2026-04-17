import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';

import {
  useAuthStore,
  canAccessPeopleArea,
  canAccessFire,
  isPortariaOnlyUser,
} from '@/store/auth.store';
import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { fireService } from '@/services/fire.service';
import { colors } from '@/theme/colors';

// People screens
import { HomeScreen }          from '@/screens/pessoas/HomeScreen';
import { CheckinScreen }       from '@/screens/pessoas/CheckinScreen';
import { MissoesScreen }       from '@/screens/pessoas/MissoesScreen';

// Portaria screens
import { ScanScreen }   from '@/screens/portaria/ScanScreen';
import { ManualScreen } from '@/screens/portaria/ManualScreen';

// Fire screens
import { FireScreen } from '@/screens/fire/FireScreen';

const Tab = createBottomTabNavigator();

const tabBarStyle = {
  backgroundColor: colors.background.surface,
  borderTopColor: colors.border,
  borderTopWidth: 1,
  paddingBottom: 4,
  height: 60,
};

const tabBarLabelStyle = {
  fontSize: 11,
  fontWeight: '600' as const,
  marginBottom: 2,
};

export function AppNavigator() {
  const { user } = useAuthStore();
  const hasPeopleArea = canAccessPeopleArea(user);
  const hasFire = canAccessFire(user);
  const isPortariaOnly = isPortariaOnlyUser(user);

  const { eventoAtivo, eventosDisponiveis } = useOperationalContext({ withNotifications: hasPeopleArea });
  const isFire = eventoAtivo?.tipo === 'fire';
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: hasPeopleArea && eventosDisponiveis.length > 0,
  });
  const notifBadge = hasPeopleArea ? missionEventAlerts.badge : undefined;
  const fireNotificationsQuery = useQuery({
    queryKey: ['fire', 'notificacoes', 'badge'],
    queryFn: fireService.notificacoes,
    enabled: hasFire,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const fireBadge = hasFire && (fireNotificationsQuery.data?.unread_count ?? 0) > 0
    ? String(fireNotificationsQuery.data?.unread_count ?? 0)
    : undefined;

  if (isPortariaOnly) {
    return (
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle,
          tabBarLabelStyle,
          tabBarActiveTintColor: colors.brand.primary,
          tabBarInactiveTintColor: colors.text.muted,
        }}
      >
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            tabBarLabel: 'Escanear',
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="qrcode-scan" color={color} size={size} />
            ),
          }}
        />
        <Tab.Screen
          name="Manual"
          component={ManualScreen}
          options={{
            tabBarLabel: 'Busca Manual',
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
      screenOptions={{
        headerShown: false,
        tabBarStyle,
        tabBarLabelStyle,
        tabBarActiveTintColor: colors.brand.primary,
        tabBarInactiveTintColor: colors.text.muted,
      }}
    >
      <Tab.Screen
        name="Checkin"
        component={CheckinScreen}
        options={{
          tabBarLabel: 'Checkin',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="map-marker-check" color={color} size={size} />
          ),
        }}
      />
      {!isFire && (
        <Tab.Screen
          name="Missoes"
          component={MissoesScreen}
          options={{
            tabBarLabel: 'Missões',
            tabBarBadge: notifBadge,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="flag-variant" color={color} size={size} />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Credencial',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="shield-account" color={color} size={size} />
          ),
        }}
      />
      {hasFire && (
        <Tab.Screen
          name="Fire"
          component={FireScreen}
          options={{
            tabBarLabel: 'FIRE',
            tabBarBadge: fireBadge,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="fire" color={color} size={size} />
            ),
          }}
        />
      )}
    </Tab.Navigator>
  );
}
