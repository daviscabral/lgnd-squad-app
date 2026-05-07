import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { getDb, getProntuarioById, getAllExercicios, getAllEventos, type LocalProntuario, type LocalExercicio, type LocalEvento } from '@/db/hakunaDb';
import { useHakunaStore } from '@/store/hakuna.store';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaAtendimento'>;

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, multiline && styles.fieldMultiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder ?? ''}
        placeholderTextColor={colors.text.muted}
        multiline={multiline}
        keyboardType={keyboardType ?? 'default'}
        autoCorrect={false}
      />
    </View>
  );
}

export function HakunaAtendimentoScreen({ navigation, route }: Props) {
  const { prontuarioId } = route.params;
  const insets = useSafeAreaInsets();
  const { enqueue, selectedExercicioId } = useHakunaStore();

  const [prontuario, setProntuario] = useState<LocalProntuario | null>(null);
  const [exercicios, setExercicios] = useState<LocalExercicio[]>([]);
  const [eventos, setEventos] = useState<LocalEvento[]>([]);
  const [exercicioId, setExercicioId] = useState<number>(selectedExercicioId);
  const [eventoId, setEventoId] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const [pa, setPa] = useState('');
  const [fc, setFc] = useState('');
  const [spo2, setSpo2] = useState('');
  const [temp, setTemp] = useState('');
  const [queixa, setQueixa] = useState('');
  const [conduta, setConduta] = useState('');
  const [obs, setObs] = useState('');

  useEffect(() => {
    (async () => {
      const db = await getDb();
      const [p, exs, evs] = await Promise.all([
        getProntuarioById(db, prontuarioId),
        getAllExercicios(db),
        getAllEventos(db),
      ]);
      setProntuario(p);
      setExercicios(exs);
      setEventos(evs);
    })();
  }, [prontuarioId]);

  async function handleSave() {
    if (!queixa.trim() && !conduta.trim()) {
      Alert.alert('Atenção', 'Preencha ao menos a queixa ou a conduta.');
      return;
    }

    setSaving(true);
    try {
      await enqueue({
        local_id: crypto.randomUUID(),
        prontuario_id: prontuarioId,
        exercicio_id: exercicioId > 0 ? exercicioId : null,
        evento_id: eventoId > 0 ? eventoId : null,
        queixa: queixa.trim(),
        conduta: conduta.trim(),
        pa: pa.trim(),
        fc: fc.trim(),
        spo2: spo2.trim(),
        temp: temp.trim(),
        obs: obs.trim(),
        created_at: new Date().toISOString(),
        synced: 0,
      });
      Alert.alert(
        'Atendimento salvo',
        'Registrado localmente. Sincronize quando houver conexão.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível salvar o atendimento.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Patient banner */}
        {prontuario && (
          <View style={styles.patientBanner}>
            <MaterialCommunityIcons name="account" size={18} color={colors.text.secondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.patientName}>{prontuario.nome}</Text>
              {prontuario.tipo_sanguineo && (
                <Text style={styles.patientSub}>Tipo sanguíneo: {prontuario.tipo_sanguineo}</Text>
              )}
            </View>
            {prontuario.risco === 'elevado' && (
              <View style={styles.riskBadge}>
                <Text style={styles.riskBadgeText}>RISCO</Text>
              </View>
            )}
          </View>
        )}

        {/* Exercício selector */}
        {exercicios.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Exercício</Text>
            <TouchableOpacity
              style={[styles.exOption, exercicioId === 0 && styles.exSelected]}
              onPress={() => setExercicioId(0)}
            >
              <Text style={styles.exOptionText}>Sem exercício</Text>
            </TouchableOpacity>
            {exercicios.map((ex) => (
              <TouchableOpacity
                key={ex.id}
                style={[styles.exOption, exercicioId === ex.id && styles.exSelected]}
                onPress={() => setExercicioId(ex.id)}
              >
                <Text style={styles.exOptionText}>{ex.nome}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Evento selector */}
        {eventos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Evento <Text style={styles.sectionOptional}>(opcional)</Text></Text>
            <TouchableOpacity
              style={[styles.exOption, eventoId === 0 && styles.exSelected]}
              onPress={() => setEventoId(0)}
            >
              <Text style={styles.exOptionText}>Sem evento</Text>
            </TouchableOpacity>
            {eventos.map((ev) => (
              <TouchableOpacity
                key={ev.id}
                style={[styles.exOption, eventoId === ev.id && styles.exSelected]}
                onPress={() => setEventoId(ev.id)}
              >
                <Text style={styles.exOptionText}>{ev.nome}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Vitals */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sinais vitais</Text>
          <View style={styles.vitalsGrid}>
            <View style={styles.vitalsCell}>
              <Field label="PA (mmHg)" value={pa} onChangeText={setPa} placeholder="120/80" />
            </View>
            <View style={styles.vitalsCell}>
              <Field label="FC (bpm)" value={fc} onChangeText={setFc} placeholder="72" keyboardType="decimal-pad" />
            </View>
            <View style={styles.vitalsCell}>
              <Field label="SpO₂ (%)" value={spo2} onChangeText={setSpo2} placeholder="98" keyboardType="decimal-pad" />
            </View>
            <View style={styles.vitalsCell}>
              <Field label="Temp (°C)" value={temp} onChangeText={setTemp} placeholder="36.5" keyboardType="decimal-pad" />
            </View>
          </View>
        </View>

        {/* Clinical */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Clínico</Text>
          <Field label="Queixa principal" value={queixa} onChangeText={setQueixa} multiline placeholder="Descreva a queixa..." />
          <Field label="Conduta" value={conduta} onChangeText={setConduta} multiline placeholder="Descreva a conduta tomada..." />
          <Field label="Observações" value={obs} onChangeText={setObs} multiline placeholder="Obs adicionais (serão espelhadas no prontuário ao sincronizar)..." />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <MaterialCommunityIcons name="content-save" size={20} color={colors.text.primary} />
          <Text style={styles.saveButtonText}>
            {saving ? 'Salvando...' : 'Salvar atendimento offline'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.md },

  patientBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  patientName: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  patientSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  riskBadge: { backgroundColor: colors.status.critical, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  riskBadgeText: { fontSize: 10, fontWeight: '700', color: colors.text.primary },

  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },
  sectionOptional: { fontWeight: '400', textTransform: 'none' },

  exOption: {
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  exSelected: { borderColor: colors.brand.primary, backgroundColor: 'rgba(200,16,46,0.08)' },
  exOptionText: { fontSize: 14, color: colors.text.primary },

  vitalsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  vitalsCell: { width: '47%' },

  field: { marginBottom: spacing.sm },
  fieldLabel: { fontSize: 12, color: colors.text.secondary, marginBottom: 4, fontWeight: '600' },
  fieldInput: {
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    fontSize: 14,
    color: colors.text.primary,
  },
  fieldMultiline: { minHeight: 80, textAlignVertical: 'top' },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brand.primary,
    borderRadius: 10,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  saveButtonDisabled: { opacity: 0.4 },
  saveButtonText: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
});
