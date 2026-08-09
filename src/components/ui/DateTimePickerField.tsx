import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { parseApiDate, formatDateTime, apiDatetimeFromDate } from '@/utils/date';
import { BottomSheet } from '@/components/ui/BottomSheet';

interface DateTimePickerFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

export function DateTimePickerField({
  label,
  value,
  onChange,
  placeholder = 'Selecionar data e hora',
}: DateTimePickerFieldProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  
  // For Android step-by-step flow
  const [androidMode, setAndroidMode] = useState<'date' | 'time' | null>(null);
  const [androidDraftDate, setAndroidDraftDate] = useState<Date | null>(null);

  const openPicker = () => {
    const initialDate = parseApiDate(value) ?? new Date();
    setDraft(initialDate);

    if (Platform.OS === 'android') {
      setAndroidMode('date');
      setAndroidDraftDate(initialDate);
    } else {
      setVisible(true);
    }
  };

  // iOS handlers
  const handleIosChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (selected) {
      setDraft(selected);
    }
  };

  const applyIosDraft = () => {
    setVisible(false);
    onChange(apiDatetimeFromDate(draft));
  };

  const clearValue = () => {
    setVisible(false);
    setAndroidMode(null);
    onChange('');
  };

  // Android handlers
  const handleAndroidChange = (_event: DateTimePickerEvent, selected?: Date) => {
    // If user cancelled
    if (!selected) {
      setAndroidMode(null);
      return;
    }

    if (androidMode === 'date') {
      // Date selected, now show time picker
      setAndroidDraftDate(selected);
      setAndroidMode('time');
    } else if (androidMode === 'time') {
      // Time selected, combine and save
      const baseDate = androidDraftDate ?? new Date();
      const combined = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate(),
        selected.getHours(),
        selected.getMinutes(),
      );
      setAndroidMode(null);
      onChange(apiDatetimeFromDate(combined));
    }
  };

  const displayLabel = value ? formatDateTime(value) : '';

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>

      <TouchableOpacity style={styles.field} onPress={openPicker} activeOpacity={0.7}>
        <Text style={[styles.fieldText, !displayLabel && styles.fieldPlaceholder]}>
          {displayLabel || placeholder}
        </Text>
        <MaterialCommunityIcons
          name="calendar-clock-outline"
          size={18}
          color={colors.text.muted}
        />
      </TouchableOpacity>

      {/* iOS Modal Picker */}
      {Platform.OS === 'ios' && (
        <BottomSheet visible={visible} onClose={() => setVisible(false)} title={label}>
          <DateTimePicker
            value={draft}
            mode="datetime"
            display="spinner"
            themeVariant="dark"
            onChange={handleIosChange}
            style={styles.picker}
          />

          <View style={styles.actions}>
            <TouchableOpacity onPress={applyIosDraft} style={styles.action}>
              <Text style={styles.actionText}>Aplicar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={clearValue} style={styles.action}>
              <Text style={styles.actionText}>Limpar</Text>
            </TouchableOpacity>
          </View>
        </BottomSheet>
      )}

      {/* Android Dialog Pickers */}
      {Platform.OS === 'android' && androidMode !== null && (
        <DateTimePicker
          value={androidMode === 'time' ? (androidDraftDate ?? new Date()) : draft}
          mode={androidMode}
          display="default"
          onChange={handleAndroidChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  fieldText: {
    fontSize: 15,
    color: colors.text.primary,
    flex: 1,
  },
  fieldPlaceholder: {
    color: colors.text.muted,
  },
  picker: { width: '100%' },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
    justifyContent: 'flex-end',
  },
  action: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
  },
});
