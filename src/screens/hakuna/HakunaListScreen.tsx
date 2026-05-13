import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { getDb, searchProntuarios, getAllProntuarios, type LocalProntuario } from '@/db/hakunaDb';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaList'>;

function RiskBadge({ risco }: { risco: string | null }) {
  const isHigh = risco === 'elevado';
  return (
    <View style={[styles.badge, isHigh ? styles.badgeHigh : styles.badgeLow]}>
      <Text style={styles.badgeText}>{isHigh ? 'ELEVADO' : 'OK'}</Text>
    </View>
  );
}

function ProntuarioRow({ item, onPress }: { item: LocalProntuario; onPress: () => void }) {
  const dobLabel = item.nascimento
    ? new Date(item.nascimento).toLocaleDateString('pt-BR')
    : '—';

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowLeft}>
        <Text style={styles.rowName}>{item.nome}</Text>
        <Text style={styles.rowSub}>
          {item.cpf ? `CPF ${item.cpf}` : ''}
          {item.cpf && item.nascimento ? ' · ' : ''}
          {item.nascimento ? dobLabel : ''}
        </Text>
        {item.tipo_sanguineo && (
          <Text style={styles.rowBlood}>
            <MaterialCommunityIcons name="water" size={12} color={colors.brand.primary} />
            {' '}{item.tipo_sanguineo}
          </Text>
        )}
      </View>
      <View style={styles.rowRight}>
        <RiskBadge risco={item.risco} />
        <MaterialCommunityIcons name="chevron-right" size={18} color={colors.text.muted} style={{ marginTop: spacing.xs }} />
      </View>
    </TouchableOpacity>
  );
}

export function HakunaListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LocalProntuario[]>([]);

  const load = useCallback(async (q: string) => {
    const db = await getDb();
    const results = q.length >= 2 ? await searchProntuarios(db, q) : await getAllProntuarios(db);
    setItems(results);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(query);
    }, [query, load]),
  );

  function handleQueryChange(text: string) {
    setQuery(text);
    load(text);
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.text.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nome ou CPF..."
          placeholderTextColor={colors.text.muted}
          value={query}
          onChangeText={handleQueryChange}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => handleQueryChange('')}>
            <MaterialCommunityIcons name="close" size={18} color={colors.text.muted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        renderItem={({ item }) => (
          <ProntuarioRow
            item={item}
            onPress={() => navigation.navigate('HakunaProntuario', { prontuarioId: item.id })}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="database-off" size={40} color={colors.text.muted} />
            <Text style={styles.emptyText}>
              {query.length > 0 ? 'Nenhum resultado encontrado.' : 'Nenhum prontuário baixado.\nSincronize na tela inicial.'}
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      />

      <TouchableOpacity
        style={[styles.fab, { bottom: insets.bottom + spacing.md }]}
        onPress={() => navigation.navigate('HakunaCreateProntuario')}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name="plus" size={22} color={colors.text.primary} />
        <Text style={styles.fabText}>Criar prontuário</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    margin: spacing.md,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text.primary },

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
  },
  rowLeft: { flex: 1 },
  rowRight: { alignItems: 'flex-end', gap: 2 },
  rowName: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
  rowSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  rowBlood: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },

  badge: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  badgeHigh: { backgroundColor: 'rgba(255,68,68,0.15)' },
  badgeLow: { backgroundColor: 'rgba(0,200,81,0.12)' },
  badgeText: { fontSize: 10, fontWeight: '700', color: colors.text.primary },

  separator: { height: 1, backgroundColor: colors.border, marginLeft: spacing.md },

  empty: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  emptyText: { fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20 },

  fab: {
    position: 'absolute',
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  fabText: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
});
