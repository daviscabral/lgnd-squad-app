import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/store/auth.store';
import { useEventoStore } from '@/store/evento.store';
import { meService } from '@/services/me.service';
import { colors } from '@/theme/colors';

// People screens
import { HomeScreen }          from '@/screens/pessoas/HomeScreen';
import { CheckinScreen }       from '@/screens/pessoas/CheckinScreen';
import { MissoesScreen }       from '@/screens/pessoas/MissoesScreen';
import { NotificacoesScreen }  from '@/screens/pessoas/NotificacoesScreen';
import { PerfilScreen }        from '@/screens/pessoas/PerfilScreen';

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
  const role = user?.role ?? 'civil';
  const roles = user?.roles ?? [role];
  const hasPortaria = roles.includes('portaria');
  const hasAdmin = roles.includes('admin');
  const hasFire = roles.includes('fire') || roles.includes('admin_fire') || roles.includes('admin');
  const hasPeopleArea = roles.some((currentRole) =>
    ['admin', 'voluntario', 'civil', 'legendario', 'fire', 'admin_fire'].includes(currentRole),
  );
  const isPortariaOnly = hasPortaria && !hasPeopleArea && !hasAdmin;

  const { eventoAtivo } = useEventoStore();
  const { data: missoes = [] } = useQuery({
    queryKey: ['me', 'missoes', eventoAtivo?.id],
    queryFn: () => meService.missoes(eventoAtivo?.id),
    enabled: hasPeopleArea && !!eventoAtivo,
    staleTime: 60_000,
  });
  const pendingCount = missoes.filter((m) => m.status === 'ATIVA').length;
  const notifBadge = pendingCount > 0 ? String(pendingCount) : undefined;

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
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Credencial',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="shield-account" color={color} size={size} />
          ),
        }}
      />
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
      <Tab.Screen
        name="Missoes"
        component={MissoesScreen}
        options={{
          tabBarLabel: 'Missões',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="flag-variant" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Notificacoes"
        component={NotificacoesScreen}
        options={{
          tabBarLabel: 'Avisos',
          tabBarBadge: notifBadge,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="bell-outline" color={color} size={size} />
          ),
        }}
      />
      {hasFire && (
        <Tab.Screen
          name="Fire"
          component={FireScreen}
          options={{
            tabBarLabel: 'FIRE',
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="fire" color={color} size={size} />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Perfil"
        component={PerfilScreen}
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-circle" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
