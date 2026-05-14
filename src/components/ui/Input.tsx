import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  containerStyle?: ViewStyle;
  secure?: boolean;
}

export function Input({
  label,
  error,
  icon,
  containerStyle,
  secure = false,
  ...props
}: InputProps) {
  const [hidden, setHidden] = useState(secure);
  const isMultiline = !!props.multiline;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}

      <View
        style={[
          styles.inputRow,
          isMultiline && styles.inputRowMultiline,
          error ? styles.inputError : styles.inputNormal,
        ]}
      >
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={20}
            color={colors.text.muted}
            style={styles.iconLeft}
          />
        )}

        <TextInput
          {...props}
          secureTextEntry={hidden}
          placeholderTextColor={colors.text.muted}
          textAlignVertical={isMultiline ? 'top' : 'center'}
          style={[styles.input, isMultiline && styles.inputMultiline, props.style]}
        />

        {secure && (
          <TouchableOpacity onPress={() => setHidden((h) => !h)} style={styles.iconRight}>
            <MaterialCommunityIcons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.text.muted}
            />
          </TouchableOpacity>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  inputRowMultiline: {
    alignItems: 'flex-start',
    minHeight: 110,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  inputNormal: { borderColor: colors.border },
  inputError:  { borderColor: colors.status.critical },
  iconLeft:  { marginRight: spacing.sm },
  iconRight: { marginLeft: spacing.sm, padding: spacing.xs },
  input: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  inputMultiline: {
    minHeight: 84,
  },
  error: {
    fontSize: 12,
    color: colors.status.critical,
    marginTop: 2,
  },
});
