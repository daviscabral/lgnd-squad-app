import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { parseApiDate, isoDateFromDate } from '@/utils/date';

interface DatePickerFieldProps {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
}

export function DatePickerField({
  label,
  value,
  onChange,
  placeholder,
}: DatePickerFieldProps): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const pickerLocale = i18n.language.replace('_', '-');
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());

  const openPicker = () => {
    setDraft(parseApiDate(value) ?? new Date());
    setVisible(true);
  };

  const handleChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (!selected) {
      return;
    }

    if (Platform.OS === 'android') {
      setVisible(false);
      onChange(isoDateFromDate(selected));

      return;
    }

    setDraft(selected);
  };

  const applyDraft = () => {
    setVisible(false);
    onChange(isoDateFromDate(draft));
  };

  const clearValue = () => {
    setVisible(false);
    onChange('');
  };

  const parsed = value ? parseApiDate(value) : null;
  const displayLabel = parsed
    ? parsed.toLocaleDateString(pickerLocale, { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '';
  const resolvedPlaceholder = placeholder ?? t('common.select_date', 'Selecionar data');

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>

      <TouchableOpacity style={styles.field} onPress={openPicker} activeOpacity={0.7}>
        <Text style={[styles.fieldText, !displayLabel && styles.fieldPlaceholder]}>
          {displayLabel || resolvedPlaceholder}
        </Text>
        <MaterialCommunityIcons
          name="calendar-outline"
          size={18}
          color={colors.text.muted}
        />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <Text style={styles.title}>{label}</Text>
              <TouchableOpacity onPress={() => setVisible(false)} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <DateTimePicker
              value={draft}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant="dark"
              locale={pickerLocale}
              onChange={handleChange}
              style={styles.picker}
            />

            {Platform.OS === 'ios' && (
              <View style={styles.actions}>
                <TouchableOpacity onPress={applyDraft} style={styles.action}>
                  <Text style={styles.actionText}>{t('common.apply')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={clearValue} style={styles.action}>
                  <Text style={styles.actionText}>{t('common.clear')}</Text>
                </TouchableOpacity>
              </View>
            )}

            {Platform.OS !== 'ios' && (
              <TouchableOpacity onPress={clearValue} style={[styles.actions, { justifyContent: 'center' }]}>
                <Text style={styles.actionText}>{t('common.clear')}</Text>
              </TouchableOpacity>
            )}
          </Pressable>
        </Pressable>
      </Modal>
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background.elevated,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: spacing.xl + spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
  },
  closeBtn: { padding: spacing.xs },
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
