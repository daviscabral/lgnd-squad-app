import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';

// TODO Fase 5: implementar PerfilScreen
export function PerfilScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>PerfilScreen — em construção</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary, justifyContent: 'center', alignItems: 'center' },
  text: { color: colors.text.secondary },
});
