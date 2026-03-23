import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';

// TODO Fase 5: implementar MissoesScreen
export function MissoesScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>MissoesScreen — em construção</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary, justifyContent: 'center', alignItems: 'center' },
  text: { color: colors.text.secondary },
});
