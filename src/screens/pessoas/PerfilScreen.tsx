import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthStore } from '@/store/auth.store';
import { useParticipantProfile } from '@/hooks/useParticipantProfile';
import { api } from '@/services/api';
import { Card } from '@/components/ui/Card';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

const ROLE_LABELS: Record<string, string> = {
  admin:      'Administrador',
  admin_fire: 'Admin FIRE',
  portaria:   'Portaria',
  fire: 'FIRE',
  voluntario: 'Pessoa',
  civil: 'Civil',
  legendario: 'Legendário',
};

const ROLE_PRIORITY = ['admin', 'admin_fire', 'portaria', 'fire', 'legendario', 'civil', 'voluntario'] as const;

function resolveDisplayRole(roles: string[] | undefined, fallback: string): string {
  const allRoles = roles?.length ? roles : [fallback];

  for (const currentRole of ROLE_PRIORITY) {
    if (allRoles.includes(currentRole)) {
      return ROLE_LABELS[currentRole] ?? currentRole;
    }
  }

  return ROLE_LABELS[fallback] ?? fallback;
}

function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function initials(nome: string): string {
  const parts = nome.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const logout = useAuthStore((state) => state.logout);
  const { participant } = useParticipantProfile();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      'Sair da conta',
      'Deseja encerrar a sessão neste dispositivo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            try {
              await api.post('/auth/logout');
            } catch {
              // Proceed even if API call fails — tokens are already invalid
            }
            await logout();
          },
        },
      ],
    );
  };

  if (!participant) return null;

  const displayRole = resolveDisplayRole(participant.roles, participant.role);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerLabel}>LGND SQUAD</Text>
          <Text style={styles.headerTitle}>Meu Perfil</Text>
      </View>

      {/* Avatar + nome */}
      <View style={styles.avatarRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(participant.nome)}</Text>
        </View>
        <View style={styles.avatarInfo}>
          <Text style={styles.userName}>{participant.nome}</Text>
          {!!participant.numero_legendario && (
            <Text style={styles.userLegend}>Nº {participant.numero_legendario}</Text>
          )}
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>
              {displayRole}
            </Text>
          </View>
        </View>
      </View>

      {/* Info card */}
      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>INFORMAÇÕES</Text>

        {!!participant.profissao && (
          <InfoRow label="Profissão" value={participant.profissao} />
        )}
        {!!participant.telefone && (
          <InfoRow label="Telefone" value={participant.telefone} />
        )}
        {!!participant.cpf && (
          <InfoRow label="CPF" value={maskCpf(participant.cpf)} />
        )}
      </Card>

      {/* Logout */}
      <TouchableOpacity
        style={[styles.logoutBtn, loggingOut && styles.logoutBtnDisabled]}
        onPress={handleLogout}
        disabled={loggingOut}
        activeOpacity={0.75}
      >
        {loggingOut ? (
          <ActivityIndicator color={colors.brand.primary} size="small" />
        ) : (
          <Text style={styles.logoutText}>Encerrar sessão</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll:   { flex: 1, backgroundColor: colors.background.primary },
  content:  { paddingHorizontal: spacing.lg, gap: spacing.lg },

  header:      { gap: 2 },
  headerLabel: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 2 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: colors.text.primary },

  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },

  avatarInfo:  { flex: 1, gap: 4 },
  userName:    { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  userLegend:  { fontSize: 13, fontWeight: '600', color: colors.brand.primary },

  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(200,16,46,0.12)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1 },

  infoCard:    { gap: spacing.sm },
  sectionLabel: {
    fontSize: 10, fontWeight: '700', color: colors.text.muted,
    letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoLabel: { fontSize: 13, color: colors.text.secondary },
  infoValue: { fontSize: 13, fontWeight: '600', color: colors.text.primary, textAlign: 'right', flex: 1, marginLeft: spacing.md },

  logoutBtn: {
    borderWidth: 1,
    borderColor: colors.brand.primary,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  logoutBtnDisabled: { opacity: 0.5 },
  logoutText: { color: colors.brand.primary, fontWeight: '700', fontSize: 15 },
});
