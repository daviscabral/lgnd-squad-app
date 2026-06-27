import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ListRenderItemInfo,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

export interface SelectOption {
  label: string;
  value: string;
}

interface SearchSelectModalProps {
  label: string;
  placeholder?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  searchPlaceholder?: string;
  emptyLabel?: string;
}

export function SearchSelectModal({
  label,
  placeholder = 'Selecionar...',
  value,
  options,
  onChange,
  searchPlaceholder = 'Buscar...',
  emptyLabel = 'Nenhum resultado',
}: SearchSelectModalProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo((): SelectOption[] => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return options;
    }

    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const selectedLabel = options.find(o => o.value === value)?.label ?? '';

  const handleSelect = (opt: SelectOption): void => {
    onChange(opt.value);
    setQuery('');
    setOpen(false);
  };

  const handleClose = (): void => {
    setQuery('');
    setOpen(false);
  };

  const renderItem = ({ item }: ListRenderItemInfo<SelectOption>): React.JSX.Element => (
    <TouchableOpacity
      style={[styles.item, item.value === value && styles.itemSelected]}
      onPress={() => handleSelect(item)}
      activeOpacity={0.7}
    >
      <Text style={[styles.itemText, item.value === value && styles.itemTextSelected]}>
        {item.label}
      </Text>
      {item.value === value && (
        <MaterialCommunityIcons name="check" size={18} color={colors.brand.primary} />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={[styles.triggerText, !selectedLabel && styles.triggerPlaceholder]}>
          {selectedLabel || placeholder}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={colors.text.muted} />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" onRequestClose={handleClose}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={22} color={colors.text.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <MaterialCommunityIcons name="magnify" size={18} color={colors.text.muted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={colors.text.muted}
              autoFocus
              clearButtonMode="while-editing"
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={o => o.value}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>{emptyLabel}</Text>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    justifyContent: 'space-between',
  },
  triggerText: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
  },
  triggerPlaceholder: { color: colors.text.muted },
  modal: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
  },
  closeBtn: { padding: spacing.xs },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: { marginRight: spacing.sm },
  searchInput: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemSelected: { backgroundColor: `${colors.brand.primary}15` },
  itemText: {
    flex: 1,
    fontSize: 15,
    color: colors.text.primary,
  },
  itemTextSelected: { color: colors.brand.primary, fontWeight: '600' },
  empty: {
    textAlign: 'center',
    color: colors.text.muted,
    paddingVertical: spacing.xl,
    fontSize: 14,
  },
});
