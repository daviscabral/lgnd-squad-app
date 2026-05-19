import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import {
  getDb,
  getHakunaUserById,
  getProntuarioById,
  searchHakunaUsers,
  type LocalHakunaUser,
  type LocalProntuario,
  type MedicalData,
} from '@/db/hakunaDb';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';
import { useHakunaStore } from '@/store/hakuna.store';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaCreateProntuario'>;
type Step = 'search' | 'form';

type FormData = {
  tipo_sanguineo: string;
  emerg_nome: string;
  emerg_tel: string;
  esposa_nome: string;
  esposa_tel: string;
  plano_nome: string;
  plano_numero: string;
  sus_numero: string;
  peso: string;
  altura: string;
  observacoes: string;
  hipertensao: boolean;
  hipertensao_detalhe: string;
  diabetes: boolean;
  diabetes_detalhe: string;
  cardiopatia: boolean;
  cardiopatia_detalhe: string;
  asma: boolean;
  asma_detalhe: string;
  epilepsia: boolean;
  epilepsia_detalhe: string;
  alergias: boolean;
  alergias_detalhe: string;
  cirurgias: boolean;
  cirurgias_detalhe: string;
  medicamentos: boolean;
  medicamentos_detalhe: string;
  outras: boolean;
  outras_detalhe: string;
};

const EMPTY_FORM: FormData = {
  tipo_sanguineo: '',
  emerg_nome: '',
  emerg_tel: '',
  esposa_nome: '',
  esposa_tel: '',
  plano_nome: '',
  plano_numero: '',
  sus_numero: '',
  peso: '',
  altura: '',
  observacoes: '',
  hipertensao: false,
  hipertensao_detalhe: '',
  diabetes: false,
  diabetes_detalhe: '',
  cardiopatia: false,
  cardiopatia_detalhe: '',
  asma: false,
  asma_detalhe: '',
  epilepsia: false,
  epilepsia_detalhe: '',
  alergias: false,
  alergias_detalhe: '',
  cirurgias: false,
  cirurgias_detalhe: '',
  medicamentos: false,
  medicamentos_detalhe: '',
  outras: false,
  outras_detalhe: '',
};

const CONDITION_FIELDS: Array<{ key: keyof MedicalData & keyof FormData; detailKey: keyof FormData; label: string }> = [
  { key: 'hipertensao', detailKey: 'hipertensao_detalhe', label: 'Hipertensão' },
  { key: 'diabetes', detailKey: 'diabetes_detalhe', label: 'Diabetes' },
  { key: 'cardiopatia', detailKey: 'cardiopatia_detalhe', label: 'Cardiopatia' },
  { key: 'asma', detailKey: 'asma_detalhe', label: 'Asma / DPOC' },
  { key: 'epilepsia', detailKey: 'epilepsia_detalhe', label: 'Epilepsia' },
  { key: 'alergias', detailKey: 'alergias_detalhe', label: 'Alergias' },
  { key: 'cirurgias', detailKey: 'cirurgias_detalhe', label: 'Cirurgias' },
  { key: 'medicamentos', detailKey: 'medicamentos_detalhe', label: 'Medicamentos em uso' },
  { key: 'outras', detailKey: 'outras_detalhe', label: 'Outras condições' },
];

function formFromProntuario(prontuario: LocalProntuario | null): FormData {
  if (!prontuario) return { ...EMPTY_FORM };
  let medical: MedicalData = {};
  try {
    medical = prontuario.medical_json ? JSON.parse(prontuario.medical_json) : {};
  } catch {
    medical = {};
  }

  return {
    tipo_sanguineo: prontuario.tipo_sanguineo ?? '',
    emerg_nome: prontuario.emerg_nome ?? '',
    emerg_tel: prontuario.emerg_tel ?? '',
    esposa_nome: prontuario.esposa_nome ?? '',
    esposa_tel: prontuario.esposa_tel ?? '',
    plano_nome: prontuario.plano_nome ?? '',
    plano_numero: prontuario.plano_numero ?? '',
    sus_numero: prontuario.sus_numero ?? '',
    peso: medical.peso ?? '',
    altura: medical.altura ?? '',
    observacoes: medical.observacoes ?? '',
    hipertensao: Boolean(medical.hipertensao),
    hipertensao_detalhe: medical.hipertensao_detalhe ?? '',
    diabetes: Boolean(medical.diabetes),
    diabetes_detalhe: medical.diabetes_detalhe ?? '',
    cardiopatia: Boolean(medical.cardiopatia),
    cardiopatia_detalhe: medical.cardiopatia_detalhe ?? '',
    asma: Boolean(medical.asma),
    asma_detalhe: medical.asma_detalhe ?? '',
    epilepsia: Boolean(medical.epilepsia),
    epilepsia_detalhe: medical.epilepsia_detalhe ?? '',
    alergias: Boolean(medical.alergias),
    alergias_detalhe: medical.alergias_detalhe ?? '',
    cirurgias: Boolean(medical.cirurgias),
    cirurgias_detalhe: medical.cirurgias_detalhe ?? '',
    medicamentos: Boolean(medical.medicamentos),
    medicamentos_detalhe: medical.medicamentos_detalhe ?? '',
    outras: Boolean(medical.outras),
    outras_detalhe: medical.outras_detalhe ?? '',
  };
}

function medicalFromForm(form: FormData): MedicalData {
  return {
    peso: form.peso.trim() || null,
    altura: form.altura.trim() || null,
    observacoes: form.observacoes.trim() || null,
    hipertensao: form.hipertensao,
    hipertensao_detalhe: form.hipertensao_detalhe.trim() || null,
    diabetes: form.diabetes,
    diabetes_detalhe: form.diabetes_detalhe.trim() || null,
    cardiopatia: form.cardiopatia,
    cardiopatia_detalhe: form.cardiopatia_detalhe.trim() || null,
    asma: form.asma,
    asma_detalhe: form.asma_detalhe.trim() || null,
    epilepsia: form.epilepsia,
    epilepsia_detalhe: form.epilepsia_detalhe.trim() || null,
    alergias: form.alergias,
    alergias_detalhe: form.alergias_detalhe.trim() || null,
    cirurgias: form.cirurgias,
    cirurgias_detalhe: form.cirurgias_detalhe.trim() || null,
    medicamentos: form.medicamentos,
    medicamentos_detalhe: form.medicamentos_detalhe.trim() || null,
    outras: form.outras,
    outras_detalhe: form.outras_detalhe.trim() || null,
  };
}

function UserRow({ item, onPress }: { item: LocalHakunaUser; onPress: () => void }) {
  const hasProntuario = item.prontuario_id != null;
  return (
    <TouchableOpacity
      style={[styles.userRow, hasProntuario && styles.userRowDisabled]}
      onPress={hasProntuario ? undefined : onPress}
      activeOpacity={hasProntuario ? 1 : 0.7}
    >
      <View style={styles.userRowLeft}>
        <Text style={styles.userName}>{item.nome}</Text>
        {item.cpf ? <Text style={styles.userSub}>CPF {item.cpf}</Text> : null}
        {item.email ? <Text style={styles.userSub}>{item.email}</Text> : null}
      </View>
      {hasProntuario ? (
        <View style={styles.existsBadge}>
          <Text style={styles.existsBadgeText}>Já tem prontuário</Text>
        </View>
      ) : (
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.muted} />
      )}
    </TouchableOpacity>
  );
}

function ToggleField({
  label,
  checked,
  detail,
  onToggle,
  onDetailChange,
}: {
  label: string;
  checked: boolean;
  detail: string;
  onToggle: () => void;
  onDetailChange: (value: string) => void;
}) {
  return (
    <View style={styles.toggleField}>
      <TouchableOpacity style={[styles.toggleButton, checked && styles.toggleButtonActive]} onPress={onToggle}>
        <MaterialCommunityIcons
          name={checked ? 'check-circle' : 'circle-outline'}
          size={18}
          color={checked ? colors.brand.accent : colors.text.muted}
        />
        <Text style={styles.toggleLabel}>{label}</Text>
      </TouchableOpacity>
      {checked ? (
        <TextInput
          style={[styles.input, styles.detailInput]}
          placeholder="Detalhes"
          placeholderTextColor={colors.text.muted}
          value={detail}
          onChangeText={onDetailChange}
          multiline
        />
      ) : null}
    </View>
  );
}

export function HakunaCreateProntuarioScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const saveProntuario = useHakunaStore((state) => state.saveProntuario);
  const editingProntuarioId = route.params?.prontuarioId;
  const isEditing = editingProntuarioId != null;

  const [step, setStep] = useState<Step>(isEditing ? 'form' : 'search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocalHakunaUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingForm, setLoadingForm] = useState(isEditing);
  const [selectedUser, setSelectedUser] = useState<LocalHakunaUser | null>(null);
  const [form, setForm] = useState<FormData>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const screenTitle = useMemo(
    () => (isEditing ? 'Editar prontuário' : 'Criar prontuário'),
    [isEditing],
  );

  useEffect(() => {
    navigation.setOptions({ title: screenTitle });
  }, [navigation, screenTitle]);

  useEffect(() => {
    if (!isEditing || !editingProntuarioId) return;
    let active = true;
    (async () => {
      setLoadingForm(true);
      try {
        const db = await getDb();
        const prontuario = await getProntuarioById(db, editingProntuarioId);
        if (!prontuario) {
          Alert.alert('Erro', 'Prontuário não encontrado localmente.');
          navigation.goBack();
          return;
        }
        const user = await getHakunaUserById(db, prontuario.usuario_id);
        if (!active) return;
        setSelectedUser(user ?? {
          usuario_id: prontuario.usuario_id,
          nome: prontuario.nome,
          cpf: prontuario.cpf,
          email: null,
          telefone: prontuario.telefone,
          nascimento: prontuario.nascimento,
          prontuario_id: prontuario.remote_id ?? prontuario.id,
          foto: null,
          synced_at: prontuario.synced_at,
        });
        setForm(formFromProntuario(prontuario));
      } finally {
        if (active) setLoadingForm(false);
      }
    })();
    return () => { active = false; };
  }, [editingProntuarioId, isEditing, navigation]);

  const doSearch = useCallback(async (value: string) => {
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const db = await getDb();
      const rows = await searchHakunaUsers(db, value.trim());
      setResults(rows);
    } finally {
      setSearching(false);
    }
  }, []);

  function handleSelectUser(user: LocalHakunaUser) {
    setSelectedUser(user);
    setStep('form');
    setForm({ ...EMPTY_FORM });
  }

  async function handleSave() {
    if (!selectedUser) {
      Alert.alert('Erro', 'Selecione um usuário antes de salvar.');
      return;
    }
    const usuarioId = Number(selectedUser.usuario_id ?? 0);
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      Alert.alert('Erro', 'O usuário selecionado está inconsistente no banco local. Faça uma nova sincronização e tente novamente.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveProntuario({
        prontuarioId: editingProntuarioId,
        usuario: {
          ...selectedUser,
          usuario_id: usuarioId,
        },
        fields: {
          tipo_sanguineo: form.tipo_sanguineo.trim() || null,
          emerg_nome: form.emerg_nome.trim() || null,
          emerg_tel: form.emerg_tel.trim() || null,
          esposa_nome: form.esposa_nome.trim() || null,
          esposa_tel: form.esposa_tel.trim() || null,
          plano_nome: form.plano_nome.trim() || null,
          plano_numero: form.plano_numero.trim() || null,
          sus_numero: form.sus_numero.trim() || null,
        },
        medical: medicalFromForm(form),
      });
      Alert.alert(
        'Prontuário salvo',
        'Os dados já ficaram gravados localmente e serão sincronizados assim que o app voltar a ficar online.',
        [
          {
            text: 'OK',
            onPress: () => navigation.replace('HakunaProntuario', { prontuarioId: saved.id }),
          },
        ],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível salvar o prontuário.';
      Alert.alert('Erro', message);
    } finally {
      setSaving(false);
    }
  }

  if (loadingForm) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.brand.primary} />
      </View>
    );
  }

  if (step === 'search' && !isEditing) {
    return (
      <View style={styles.container}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.text.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar usuário já sincronizado..."
            placeholderTextColor={colors.text.muted}
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              doSearch(text);
            }}
            autoCorrect={false}
            autoCapitalize="none"
            autoFocus
          />
          {searching ? <ActivityIndicator size="small" color={colors.text.muted} /> : null}
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => String(item.usuario_id)}
          renderItem={({ item }) => <UserRow item={item} onPress={() => handleSelectUser(item)} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialCommunityIcons name="account-search" size={40} color={colors.text.muted} />
              <Text style={styles.emptyText}>
                {query.trim().length >= 2
                  ? 'Nenhum usuário elegível encontrado no banco local.'
                  : 'Sincronize a missão FIRE e digite pelo menos 2 caracteres para buscar.'}
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {selectedUser ? (
          <View style={styles.selectedUser}>
            <MaterialCommunityIcons name="account" size={20} color={colors.brand.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedUserName}>{selectedUser.nome}</Text>
              {selectedUser.cpf ? <Text style={styles.selectedUserSub}>CPF {selectedUser.cpf}</Text> : null}
            </View>
            {!isEditing ? (
              <TouchableOpacity onPress={() => setStep('search')}>
                <Text style={styles.changeLink}>Trocar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Dados básicos</Text>
          <TextInput
            style={styles.input}
            placeholder="Tipo sanguíneo"
            placeholderTextColor={colors.text.muted}
            value={form.tipo_sanguineo}
            onChangeText={(value) => setForm((current) => ({ ...current, tipo_sanguineo: value }))}
            autoCapitalize="characters"
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            placeholder="Plano de saúde"
            placeholderTextColor={colors.text.muted}
            value={form.plano_nome}
            onChangeText={(value) => setForm((current) => ({ ...current, plano_nome: value }))}
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            placeholder="Número do plano"
            placeholderTextColor={colors.text.muted}
            value={form.plano_numero}
            onChangeText={(value) => setForm((current) => ({ ...current, plano_numero: value }))}
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            placeholder="Número do SUS"
            placeholderTextColor={colors.text.muted}
            value={form.sus_numero}
            onChangeText={(value) => setForm((current) => ({ ...current, sus_numero: value }))}
          />
        </View>

        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Contatos</Text>
          <Text style={styles.sectionHint}>
            Preencha quem deve ser acionado em uma urgência. Se o contato principal for o cônjuge, repita só uma vez no primeiro bloco.
          </Text>

          <View style={styles.contactGroup}>
            <Text style={styles.contactGroupTitle}>Contato principal de emergência</Text>
            <TextInput
              style={styles.input}
              placeholder="Nome completo"
              placeholderTextColor={colors.text.muted}
              value={form.emerg_nome}
              onChangeText={(value) => setForm((current) => ({ ...current, emerg_nome: value }))}
            />
            <TextInput
              style={[styles.input, styles.inputSpacing]}
              placeholder="Telefone / WhatsApp"
              placeholderTextColor={colors.text.muted}
              value={form.emerg_tel}
              onChangeText={(value) => setForm((current) => ({ ...current, emerg_tel: value }))}
              keyboardType="phone-pad"
            />
          </View>

          <View style={[styles.contactGroup, styles.contactGroupSpacing]}>
            <Text style={styles.contactGroupTitle}>Cônjuge ou responsável adicional</Text>
            <Text style={styles.contactGroupHint}>
              Opcional. Use quando houver um segundo contato relevante além do principal.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Nome completo"
              placeholderTextColor={colors.text.muted}
              value={form.esposa_nome}
              onChangeText={(value) => setForm((current) => ({ ...current, esposa_nome: value }))}
            />
            <TextInput
              style={[styles.input, styles.inputSpacing]}
              placeholder="Telefone / WhatsApp"
              placeholderTextColor={colors.text.muted}
              value={form.esposa_tel}
              onChangeText={(value) => setForm((current) => ({ ...current, esposa_tel: value }))}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Dados clínicos</Text>
          <TextInput
            style={styles.input}
            placeholder="Peso (kg)"
            placeholderTextColor={colors.text.muted}
            value={form.peso}
            onChangeText={(value) => setForm((current) => ({ ...current, peso: value }))}
            keyboardType="decimal-pad"
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            placeholder="Altura (m)"
            placeholderTextColor={colors.text.muted}
            value={form.altura}
            onChangeText={(value) => setForm((current) => ({ ...current, altura: value }))}
            keyboardType="decimal-pad"
          />
          <TextInput
            style={[styles.input, styles.inputSpacing, styles.textArea]}
            placeholder="Observações gerais"
            placeholderTextColor={colors.text.muted}
            value={form.observacoes}
            onChangeText={(value) => setForm((current) => ({ ...current, observacoes: value }))}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Comorbidades e histórico</Text>
          {CONDITION_FIELDS.map((field) => (
            <ToggleField
              key={field.key}
              label={field.label}
              checked={Boolean(form[field.key])}
              detail={String(form[field.detailKey] ?? '')}
              onToggle={() => setForm((current) => ({ ...current, [field.key]: !current[field.key] }))}
              onDetailChange={(value) => setForm((current) => ({ ...current, [field.detailKey]: value }))}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.text.primary} size="small" />
          ) : (
            <MaterialCommunityIcons name="content-save" size={20} color={colors.text.primary} />
          )}
          <Text style={styles.saveButtonText}>{saving ? 'Salvando...' : 'Salvar prontuário'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background.primary },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background.surface,
    margin: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    minHeight: 52,
    color: colors.text.primary,
    fontSize: 15,
  },
  separator: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  empty: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl * 2,
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyText: {
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  userRowDisabled: { opacity: 0.6 },
  userRowLeft: { flex: 1, gap: 2 },
  userName: { color: colors.text.primary, fontSize: 16, fontWeight: '700' },
  userSub: { color: colors.text.secondary, fontSize: 13 },
  existsBadge: {
    borderRadius: 999,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  existsBadgeText: { color: colors.text.secondary, fontSize: 12, fontWeight: '700' },
  selectedUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
  },
  selectedUserName: { color: colors.text.primary, fontSize: 16, fontWeight: '700' },
  selectedUserSub: { color: colors.text.secondary, fontSize: 13 },
  changeLink: { color: colors.brand.accent, fontWeight: '700' },
  formSection: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  formSectionTitle: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: spacing.md,
  },
  sectionHint: {
    color: colors.text.secondary,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  contactGroup: {
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.elevated,
  },
  contactGroupSpacing: {
    marginTop: spacing.sm,
  },
  contactGroupTitle: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  contactGroupHint: {
    color: colors.text.secondary,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.md,
    color: colors.text.primary,
  },
  inputSpacing: { marginTop: spacing.sm },
  textArea: {
    minHeight: 110,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  toggleField: { marginBottom: spacing.sm },
  toggleButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toggleButtonActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.background.elevated,
  },
  toggleLabel: { color: colors.text.primary, fontSize: 14, fontWeight: '600' },
  detailInput: { marginTop: spacing.sm, minHeight: 72, paddingTop: spacing.md, paddingBottom: spacing.md },
  saveButton: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: colors.brand.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { color: colors.text.primary, fontSize: 15, fontWeight: '800' },
});
