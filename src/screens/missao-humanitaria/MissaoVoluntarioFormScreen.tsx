import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  listProfissoes,
  Profissao,
} from '@/services/missaoHumanitaria.service';
import { type MissaoCandidatura, type AceiteConfig, type DocumentoCandidatura, type DocumentoTipo, prontidaoService } from '@/services/prontidao.service';
import { useMinhaCandidaturaState, useSalvarCandidatura } from '@/hooks/useProntidao';
import { MissaoCalendarioPicker } from '@/components/missao-humanitaria/MissaoCalendarioPicker';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { SearchSelectModal, SelectOption } from '@/components/ui/SearchSelectModal';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { formatDate } from '@/utils/date';
import type { ProntidaoStackParamList } from '@/navigation/ProntidaoNavigator';

// ── Types ──────────────────────────────────────────────────────

interface FormState {
  nome: string;
  cpf: string;
  email: string;
  telefone: string;
  data_nascimento: string;
  nacionalidade: string;
  estado_civil: string;
  end_cidade: string;
  end_estado: string;
  end_pais: string;
  igreja_pista_regiao: string;
  lider_referencia_lgnd: string;
  idioma_nivel_espanhol: string;
  idioma_nivel_ingles: string;
  idiomas_outros: string;
  profissao: string;
  registro_profissional_tipo: string;
  registro_profissional_numero: string;
  registro_profissional_uf: string;
  passaporte_numero: string;
  passaporte_validade: string;
  civp_numero: string;
  tem_seguro_viagem: boolean;
  seguro_viagem_operadora: string;
  seguro_viagem_numero: string;
  seguro_viagem_validade: string;
  saude_fisica_obs: string;
  saude_emocional_obs: string;
  restricao_alimentar: string;
  tipo_sanguineo: string;
  medicamentos_missao: string;
  eventos_medicos_graves: string;
  condicao_respiratoria: string;
  limitacao_fisica: string;
  apto_caminhar: boolean;
  apto_alojamento: boolean;
  apto_baixa_sanitaria: boolean;
  declara_apto_risco: boolean;
  acompanhamento_psicologico: boolean;
  medicacao_controlada: boolean;
  historico_crise_emocional: boolean;
  obedece_ordens_pressao: boolean;
  ciente_sofrimento: boolean;
  alergias: string;
  comorbidades: boolean;
  comorbidades_detalhe: string;
  cirurgias: boolean;
  cirurgias_detalhe: string;
  medicacao_continua: boolean;
  medicacao_continua_detalhe: string;
  vacina_febre_amarela: boolean;
  vacina_hepatite_a: boolean;
  vacina_hepatite_b: boolean;
  vacina_tifoide: boolean;
  vacina_covid: boolean;
  disponibilidade_inicio: string;
  disponibilidade_fim: string;
  status_disponibilidade: string;
  periodo_ida_inicio: string;
  periodo_ida_fim: string;
  permanencia_max_dias: string;
  retorno_limite: string;
  pode_estender: boolean;
  flexibilidade_rota: boolean;
  passagem_comprada: boolean;
  voo_ida_numero: string;
  companhia_ida: string;
  aeroporto_saida: string;
  chegada_data_hora: string;
  voo_volta_numero: string;
  companhia_volta: string;
  aeroporto_retorno: string;
  chegada_estimada: string;
  partida_estimada: string;
  transporte_proprio: boolean;
  transporte_obs: string;
  emergencia_nome: string;
  emergencia_telefone: string;
  emergencia_relacao: string;
  autorizacao_tratamento_emergencial: boolean;
  habilidades: string;
  experiencia_missao: string;
  treinamentos_resumo: string;
  habilidades_praticas: string;
  participou_missao_humanitaria: boolean;
  atuou_desastre_real: boolean;
  tarefas_simples_disposto: string;
  expectativa_funcao_especifica: string;
  pode_atuar_legalmente_exterior: string;
  aceita_realocacao: boolean;
  restricao_alojamento: string;
  autorizacao_familia: boolean;
  condicao_financeira: boolean;
  acionamento_curto_prazo: boolean;
  impedimento_migratorio: boolean;
  equipamentos_epi: string;
  equipamentos_comunicacao: string;
  equipamentos_apoio: string;
  recursos_tecnicos: string;
  autonomia_dias: string;
  declara_equipamentos_responsabilidade: boolean;
  motivacao: string;
  observacoes_candidato: string;
}

const EMPTY_FORM: FormState = {
  nome: '',
  cpf: '',
  email: '',
  telefone: '',
  data_nascimento: '',
  nacionalidade: '',
  estado_civil: '',
  end_cidade: '',
  end_estado: '',
  end_pais: '',
  igreja_pista_regiao: '',
  lider_referencia_lgnd: '',
  idioma_nivel_espanhol: 'nenhum',
  idioma_nivel_ingles: 'nenhum',
  idiomas_outros: '',
  profissao: '',
  registro_profissional_tipo: '',
  registro_profissional_numero: '',
  registro_profissional_uf: '',
  passaporte_numero: '',
  passaporte_validade: '',
  civp_numero: '',
  tem_seguro_viagem: false,
  seguro_viagem_operadora: '',
  seguro_viagem_numero: '',
  seguro_viagem_validade: '',
  saude_fisica_obs: '',
  saude_emocional_obs: '',
  restricao_alimentar: '',
  tipo_sanguineo: '',
  medicamentos_missao: '',
  eventos_medicos_graves: '',
  condicao_respiratoria: '',
  limitacao_fisica: '',
  apto_caminhar: false,
  apto_alojamento: false,
  apto_baixa_sanitaria: false,
  declara_apto_risco: false,
  acompanhamento_psicologico: false,
  medicacao_controlada: false,
  historico_crise_emocional: false,
  obedece_ordens_pressao: false,
  ciente_sofrimento: false,
  alergias: '',
  comorbidades: false,
  comorbidades_detalhe: '',
  cirurgias: false,
  cirurgias_detalhe: '',
  medicacao_continua: false,
  medicacao_continua_detalhe: '',
  vacina_febre_amarela: false,
  vacina_hepatite_a: false,
  vacina_hepatite_b: false,
  vacina_tifoide: false,
  vacina_covid: false,
  disponibilidade_inicio: '',
  disponibilidade_fim: '',
  status_disponibilidade: 'interesse',
  periodo_ida_inicio: '',
  periodo_ida_fim: '',
  permanencia_max_dias: '',
  retorno_limite: '',
  pode_estender: false,
  flexibilidade_rota: false,
  passagem_comprada: false,
  voo_ida_numero: '',
  companhia_ida: '',
  aeroporto_saida: '',
  chegada_data_hora: '',
  voo_volta_numero: '',
  companhia_volta: '',
  aeroporto_retorno: '',
  chegada_estimada: '',
  partida_estimada: '',
  transporte_proprio: false,
  transporte_obs: '',
  emergencia_nome: '',
  emergencia_telefone: '',
  emergencia_relacao: '',
  autorizacao_tratamento_emergencial: false,
  habilidades: '',
  experiencia_missao: '',
  treinamentos_resumo: '',
  habilidades_praticas: '',
  participou_missao_humanitaria: false,
  atuou_desastre_real: false,
  tarefas_simples_disposto: '',
  expectativa_funcao_especifica: '',
  pode_atuar_legalmente_exterior: '',
  aceita_realocacao: false,
  restricao_alojamento: '',
  autorizacao_familia: false,
  condicao_financeira: false,
  acionamento_curto_prazo: false,
  impedimento_migratorio: false,
  equipamentos_epi: '',
  equipamentos_comunicacao: '',
  equipamentos_apoio: '',
  recursos_tecnicos: '',
  autonomia_dias: '',
  declara_equipamentos_responsabilidade: false,
  motivacao: '',
  observacoes_candidato: '',
};

type StepKey = 'identidade' | 'saude' | 'vacinas' | 'disponibilidade' | 'logistica' | 'motivacao' | 'aceites' | 'revisao';

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function getInternationalValidationErrorKey(form: FormState): string | null {
  if (!form.passaporte_numero.trim()) {
    return 'prontidao.form.error.passport_number_required';
  }

  if (!isIsoDate(form.passaporte_validade.trim())) {
    return 'prontidao.form.error.passport_expiry_required';
  }

  if (!form.civp_numero.trim()) {
    return 'prontidao.form.error.civp_required';
  }

  if (!form.vacina_febre_amarela) {
    return 'prontidao.form.error.yellow_fever_required';
  }

  if (!form.tem_seguro_viagem) {
    return 'prontidao.form.error.travel_insurance_required';
  }

  if (!form.seguro_viagem_operadora.trim()) {
    return 'prontidao.form.error.insurance_provider_required';
  }

  if (!form.seguro_viagem_numero.trim()) {
    return 'prontidao.form.error.insurance_number_required';
  }

  if (!isIsoDate(form.seguro_viagem_validade.trim())) {
    return 'prontidao.form.error.insurance_expiry_required';
  }

  return null;
}

function getApiErrorMessage(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const response = (error as {
    response?: {
      data?: {
        error?: { message?: unknown };
        message?: unknown;
      };
    };
  }).response;

  const message = response?.data?.error?.message ?? response?.data?.message;

  return typeof message === 'string' && message.trim() ? message.trim() : null;
}

function formatMaybeDate(value: string, fallback: string): string {
  return value ? formatDate(value) : fallback;
}

// ── Reusable field primitives ─────────────────────────────────

function TextFieldSimple({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}): React.JSX.Element {
  const { Input } = require('@/components/ui/Input') as { Input: React.ComponentType<any> };

  return (
    <View style={fieldStyles.group}>
      <Text style={fieldStyles.label}>{label}</Text>
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
      />
    </View>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={sectionStyles.card}>
      {title ? <Text style={sectionStyles.title}>{title}</Text> : null}
      {description ? <Text style={sectionStyles.description}>{description}</Text> : null}
      <View style={sectionStyles.content}>{children}</View>
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[switchStyles.row, value && switchStyles.rowActive]}
      onPress={() => onValueChange(!value)}
    >
      <Text style={switchStyles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.brand.primary }}
        thumbColor={colors.text.primary}
      />
    </TouchableOpacity>
  );
}

// ── Step renders ──────────────────────────────────────────────

function DocumentUploadButton({
  label,
  tipo,
  eventoId,
  documentos,
  onDocumentUploaded,
}: {
  label: string;
  tipo: DocumentoTipo;
  eventoId: number;
  documentos: DocumentoCandidatura[];
  onDocumentUploaded: (docs: DocumentoCandidatura[]) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const existing = documentos.find(d => d.tipo === tipo);

  const pickSource = (): Promise<'gallery' | 'files' | null> =>
    new Promise((resolve) => {
      Alert.alert(
        t('profile.pick_source_title'),
        undefined,
        [
          { text: t('profile.pick_source_gallery'), onPress: () => resolve('gallery') },
          { text: t('profile.pick_source_files'),   onPress: () => resolve('files') },
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
        ],
      );
    });

  const handlePick = async (): Promise<void> => {
    const source = await pickSource();

    if (!source) {
      return;
    }

    let uri: string;
    let name: string;
    let mimeType: string | undefined;

    if (source === 'gallery') {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      const asset = result.assets[0];
      uri = asset.uri;
      name = asset.fileName ?? `${tipo}_${Date.now()}.jpg`;
      mimeType = asset.mimeType ?? 'image/jpeg';
    } else {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      uri = asset.uri;
      name = asset.name;
      mimeType = asset.mimeType ?? 'application/octet-stream';
    }

    setUploading(true);
    try {
      const { documentos: updated } = await prontidaoService.uploadDocumento(
        eventoId,
        tipo,
        { uri, name, mimeType },
      );
      onDocumentUploaded(updated);
    } catch {
      Alert.alert(t('prontidao.form.doc_upload_error'), '');
    } finally {
      setUploading(false);
    }
  };

  const isUploaded = !!existing;

  return (
    <TouchableOpacity
      style={[docUploadStyles.button, isUploaded && docUploadStyles.buttonUploaded]}
      onPress={handlePick}
      activeOpacity={0.7}
    >
      {uploading ? (
        <ActivityIndicator size="small" color={colors.brand.primary} />
      ) : (
        <MaterialCommunityIcons
          name={isUploaded ? 'check-circle-outline' : 'camera-plus-outline'}
          size={20}
          color={isUploaded ? colors.status.active : colors.text.muted}
        />
      )}
      <Text style={[docUploadStyles.label, isUploaded && docUploadStyles.labelUploaded]}>
        {isUploaded ? t('prontidao.form.doc_upload_success') : label}
      </Text>
    </TouchableOpacity>
  );
}

function StepIdentidade({
  form,
  update,
  profissaoOptions,
  internacional,
  eventoId,
  documentos,
  onDocumentUploaded,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
  profissaoOptions: SelectOption[];
  internacional: boolean;
  eventoId: number;
  documentos: DocumentoCandidatura[];
  onDocumentUploaded: (docs: DocumentoCandidatura[]) => void;
}): React.JSX.Element {
  const { t } = useTranslation();

  const infoKey = internacional
    ? 'prontidao.form.identity_info_international'
    : 'prontidao.form.identity_info_national';

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t(infoKey)}</Text>
      <SectionCard
        title={t('prontidao.form.identity_section.identity_title')}
        description={t('prontidao.form.identity_section.identity_description')}
      >
        <TextFieldSimple
          label={t('prontidao.form.field.full_name_label')}
          value={form.nome}
          onChangeText={v => update({ nome: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.cpf_label')}
          value={form.cpf}
          onChangeText={v => update({ cpf: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.birth_date_label')}
          value={form.data_nascimento}
          onChangeText={v => update({ data_nascimento: v })}
          placeholder={t('prontidao.form.field.date_format_placeholder')}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.whatsapp_label')}
          value={form.telefone}
          onChangeText={v => update({ telefone: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.email_label')}
          value={form.email}
          onChangeText={v => update({ email: v })}
        />
      </SectionCard>

      <SectionCard title={t('prontidao.form.identity_section.profile_title')}>
        <TextFieldSimple
          label={t('prontidao.form.field.nationality_label')}
          value={form.nacionalidade}
          onChangeText={v => update({ nacionalidade: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.marital_status_label')}
          value={form.estado_civil}
          onChangeText={v => update({ estado_civil: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.city_label')}
          value={form.end_cidade}
          onChangeText={v => update({ end_cidade: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.state_label')}
          value={form.end_estado}
          onChangeText={v => update({ end_estado: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.country_label')}
          value={form.end_pais}
          onChangeText={v => update({ end_pais: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.church_region_label')}
          value={form.igreja_pista_regiao}
          onChangeText={v => update({ igreja_pista_regiao: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.leader_reference_label')}
          value={form.lider_referencia_lgnd}
          onChangeText={v => update({ lider_referencia_lgnd: v })}
        />
      </SectionCard>

      <SectionCard title={t('prontidao.form.identity_section.skills_title')}>
        <TextFieldSimple
          label={t('prontidao.form.field.spanish_level_label')}
          value={form.idioma_nivel_espanhol}
          onChangeText={v => update({ idioma_nivel_espanhol: v })}
          placeholder={t('prontidao.form.field.language_level_placeholder')}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.english_level_label')}
          value={form.idioma_nivel_ingles}
          onChangeText={v => update({ idioma_nivel_ingles: v })}
          placeholder={t('prontidao.form.field.language_level_placeholder')}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.other_languages_label')}
          value={form.idiomas_outros}
          onChangeText={v => update({ idiomas_outros: v })}
        />
        <SearchSelectModal
          label={t('prontidao.form.field.profession_label')}
          placeholder={t('prontidao.form.field.profession_placeholder')}
          value={form.profissao}
          options={profissaoOptions}
          onChange={v => update({ profissao: v })}
          searchPlaceholder={t('prontidao.form.field.search_profession_placeholder')}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.professional_registry_type_label')}
          value={form.registro_profissional_tipo}
          onChangeText={v => update({ registro_profissional_tipo: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.professional_registry_number_label')}
          value={form.registro_profissional_numero}
          onChangeText={v => update({ registro_profissional_numero: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.professional_registry_state_label')}
          value={form.registro_profissional_uf}
          onChangeText={v => update({ registro_profissional_uf: v })}
        />
      </SectionCard>

      {internacional && (
        <SectionCard
          title={t('prontidao.form.identity_section.travel_title')}
          description={t('prontidao.form.identity_section.travel_description')}
        >
          <TextFieldSimple
            label={t('prontidao.form.field.passport_number_label')}
            value={form.passaporte_numero}
            onChangeText={v => update({ passaporte_numero: v })}
            placeholder={t('prontidao.form.field.passport_number_placeholder')}
          />
          <DatePickerField
            label={t('prontidao.form.field.passport_expiry_label')}
            value={form.passaporte_validade}
            onChange={v => update({ passaporte_validade: v })}
          />
          <DocumentUploadButton
            label={t('prontidao.form.field.passport_photo_label')}
            tipo="passaporte"
            eventoId={eventoId}
            documentos={documentos}
            onDocumentUploaded={onDocumentUploaded}
          />
          <TextFieldSimple
            label={t('prontidao.form.field.civp_label')}
            value={form.civp_numero}
            onChangeText={v => update({ civp_numero: v })}
            placeholder={t('prontidao.form.field.civp_placeholder')}
          />
          <DocumentUploadButton
            label={t('prontidao.form.field.civp_photo_label')}
            tipo="civp"
            eventoId={eventoId}
            documentos={documentos}
            onDocumentUploaded={onDocumentUploaded}
          />

          <SwitchRow
            label={t('prontidao.form.field.travel_insurance_label')}
            value={form.tem_seguro_viagem}
            onValueChange={v => update({ tem_seguro_viagem: v })}
          />

          {form.tem_seguro_viagem && (
            <>
              <TextFieldSimple
                label={t('prontidao.form.field.insurance_provider_label')}
                value={form.seguro_viagem_operadora}
                onChangeText={v => update({ seguro_viagem_operadora: v })}
                placeholder={t('prontidao.form.field.insurance_provider_placeholder')}
              />
              <TextFieldSimple
                label={t('prontidao.form.field.insurance_number_label')}
                value={form.seguro_viagem_numero}
                onChangeText={v => update({ seguro_viagem_numero: v })}
                placeholder={t('prontidao.form.field.insurance_number_placeholder')}
              />
              <DatePickerField
                label={t('prontidao.form.field.insurance_expiry_label')}
                value={form.seguro_viagem_validade}
                onChange={v => update({ seguro_viagem_validade: v })}
              />
              <DocumentUploadButton
                label={t('prontidao.form.field.insurance_photo_label')}
                tipo="seguro_viagem"
                eventoId={eventoId}
                documentos={documentos}
                onDocumentUploaded={onDocumentUploaded}
              />
            </>
          )}
        </SectionCard>
      )}
    </View>
  );
}

function StepSaude({
  form,
  update,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
}): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.health_info')}</Text>

      <TextFieldSimple
        label={t('prontidao.form.field.physical_health_label')}
        value={form.saude_fisica_obs}
        onChangeText={v => update({ saude_fisica_obs: v })}
        placeholder={t('prontidao.form.field.physical_health_placeholder')}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.emotional_health_label')}
        value={form.saude_emocional_obs}
        onChangeText={v => update({ saude_emocional_obs: v })}
        placeholder={t('prontidao.form.field.emotional_health_placeholder')}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.dietary_label')}
        value={form.restricao_alimentar}
        onChangeText={v => update({ restricao_alimentar: v })}
        placeholder={t('prontidao.form.field.dietary_placeholder')}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.blood_type_label')}
        value={form.tipo_sanguineo}
        onChangeText={v => update({ tipo_sanguineo: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.allergies_label')}
        value={form.alergias}
        onChangeText={v => update({ alergias: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.mission_medications_label')}
        value={form.medicamentos_missao}
        onChangeText={v => update({ medicamentos_missao: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.severe_medical_events_label')}
        value={form.eventos_medicos_graves}
        onChangeText={v => update({ eventos_medicos_graves: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.respiratory_condition_label')}
        value={form.condicao_respiratoria}
        onChangeText={v => update({ condicao_respiratoria: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.physical_limitation_label')}
        value={form.limitacao_fisica}
        onChangeText={v => update({ limitacao_fisica: v })}
        multiline
      />
      <SwitchRow
        label={t('prontidao.form.field.fit_walk_label')}
        value={form.apto_caminhar}
        onValueChange={v => update({ apto_caminhar: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.fit_lodging_label')}
        value={form.apto_alojamento}
        onValueChange={v => update({ apto_alojamento: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.fit_low_sanitation_label')}
        value={form.apto_baixa_sanitaria}
        onValueChange={v => update({ apto_baixa_sanitaria: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.declare_fit_risk_label')}
        value={form.declara_apto_risco}
        onValueChange={v => update({ declara_apto_risco: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.psych_followup_label')}
        value={form.acompanhamento_psicologico}
        onValueChange={v => update({ acompanhamento_psicologico: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.controlled_medication_label')}
        value={form.medicacao_controlada}
        onValueChange={v => update({ medicacao_controlada: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.emotional_crisis_history_label')}
        value={form.historico_crise_emocional}
        onValueChange={v => update({ historico_crise_emocional: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.obey_pressure_label')}
        value={form.obedece_ordens_pressao}
        onValueChange={v => update({ obedece_ordens_pressao: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.aware_suffering_label')}
        value={form.ciente_sofrimento}
        onValueChange={v => update({ ciente_sofrimento: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.chronic_condition_label')}
        value={form.comorbidades}
        onValueChange={v => update({ comorbidades: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.chronic_condition_detail_label')}
        value={form.comorbidades_detalhe}
        onChangeText={v => update({ comorbidades_detalhe: v })}
        multiline
      />
      <SwitchRow
        label={t('prontidao.form.field.continuous_medication_label')}
        value={form.medicacao_continua}
        onValueChange={v => update({ medicacao_continua: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.continuous_medication_detail_label')}
        value={form.medicacao_continua_detalhe}
        onChangeText={v => update({ medicacao_continua_detalhe: v })}
        multiline
      />
      <SwitchRow
        label={t('prontidao.form.field.surgery_label')}
        value={form.cirurgias}
        onValueChange={v => update({ cirurgias: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.surgery_detail_label')}
        value={form.cirurgias_detalhe}
        onChangeText={v => update({ cirurgias_detalhe: v })}
        multiline
      />
    </View>
  );
}

function StepVacinas({
  form,
  update,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
}): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.vaccines_info')}</Text>

      <SwitchRow
        label={t('prontidao.form.field.vaccine_yellow_fever')}
        value={form.vacina_febre_amarela}
        onValueChange={v => update({ vacina_febre_amarela: v })}
      />

      <SwitchRow
        label={t('prontidao.form.field.vaccine_hepatitis_a')}
        value={form.vacina_hepatite_a}
        onValueChange={v => update({ vacina_hepatite_a: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.vaccine_hepatitis_b')}
        value={form.vacina_hepatite_b}
        onValueChange={v => update({ vacina_hepatite_b: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.vaccine_typhoid')}
        value={form.vacina_tifoide}
        onValueChange={v => update({ vacina_tifoide: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.vaccine_covid19')}
        value={form.vacina_covid}
        onValueChange={v => update({ vacina_covid: v })}
      />
    </View>
  );
}

function StepDisponibilidade({
  form,
  update,
  eventoId,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
  eventoId: number;
}): React.JSX.Element {
  const { t } = useTranslation();

  const statusOptions: SelectOption[] = [
    { label: t('prontidao.form.availability_status.interesse'), value: 'interesse' },
    { label: t('prontidao.form.availability_status.disponivel'), value: 'disponivel' },
    { label: t('prontidao.form.availability_status.confirmado'), value: 'confirmado' },
    { label: t('prontidao.form.availability_status.indisponivel'), value: 'indisponivel' },
  ];

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.availability_info')}</Text>
      <SectionCard title={t('prontidao.form.availability_section.calendar_title')}>
        <DatePickerField
          label={t('prontidao.form.field.availability_start_label')}
          value={form.disponibilidade_inicio}
          onChange={v => update({ disponibilidade_inicio: v })}
        />
        <DatePickerField
          label={t('prontidao.form.field.availability_end_label')}
          value={form.disponibilidade_fim}
          onChange={v => update({ disponibilidade_fim: v })}
        />

        <MissaoCalendarioPicker
          eventoId={eventoId}
          selectedStart={form.disponibilidade_inicio || null}
          selectedEnd={form.disponibilidade_fim || null}
          onRangeChange={(start, end) =>
            update({ disponibilidade_inicio: start, disponibilidade_fim: end })
          }
        />

        {form.disponibilidade_inicio && form.disponibilidade_fim && (
          <Text style={styles.selectedRange}>
            {t('prontidao.form.availability_range', {
              start: form.disponibilidade_inicio,
              end: form.disponibilidade_fim,
            })}
          </Text>
        )}
      </SectionCard>

      <SectionCard title={t('prontidao.form.availability_section.rules_title')}>
        <SearchSelectModal
          label={t('prontidao.form.field.availability_status_label')}
          placeholder={t('prontidao.form.field.availability_status_placeholder')}
          value={form.status_disponibilidade}
          options={statusOptions}
          onChange={v => update({ status_disponibilidade: v })}
        />
        <SwitchRow
          label={t('prontidao.form.field.route_flexibility_label')}
          value={form.flexibilidade_rota}
          onValueChange={v => update({ flexibilidade_rota: v })}
        />
        <SwitchRow
          label={t('prontidao.form.field.can_extend_label')}
          value={form.pode_estender}
          onValueChange={v => update({ pode_estender: v })}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.max_stay_days_label')}
          value={form.permanencia_max_dias}
          onChangeText={v => update({ permanencia_max_dias: v })}
        />
        <DatePickerField
          label={t('prontidao.form.field.return_deadline_label')}
          value={form.retorno_limite}
          onChange={v => update({ retorno_limite: v })}
        />
      </SectionCard>

      <SectionCard title={t('prontidao.form.availability_section.travel_title')}>
        <DatePickerField
          label={t('prontidao.form.field.arrival_date_label')}
          value={form.chegada_estimada}
          onChange={v => update({ chegada_estimada: v })}
        />
        <DatePickerField
          label={t('prontidao.form.field.departure_date_label')}
          value={form.partida_estimada}
          onChange={v => update({ partida_estimada: v })}
        />
      </SectionCard>
    </View>
  );
}

function StepLogistica({
  form,
  update,
  missaoPermiteVeiculo,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
  missaoPermiteVeiculo: boolean;
}): React.JSX.Element {
  const { t } = useTranslation();

  const relationshipOptions: SelectOption[] = [
    { label: t('prontidao.relationship.conjuge'), value: 'conjuge' },
    { label: t('prontidao.relationship.pais'), value: 'pais' },
    { label: t('prontidao.relationship.filhos'), value: 'filhos' },
    { label: t('prontidao.relationship.irmaos'), value: 'irmaos' },
    { label: t('prontidao.relationship.outro'), value: 'outro' },
  ];

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.logistics_info')}</Text>
      <SectionCard title={t('prontidao.form.logistics_section.flights_title')}>
        <SwitchRow
          label={t('prontidao.form.field.ticket_purchased_label')}
          value={form.passagem_comprada}
          onValueChange={v => update({ passagem_comprada: v })}
        />

        {form.passagem_comprada && (
          <>
            <TextFieldSimple
              label={t('prontidao.form.field.outbound_flight_label')}
              value={form.voo_ida_numero}
              onChangeText={v => update({ voo_ida_numero: v })}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.outbound_airline_label')}
              value={form.companhia_ida}
              onChangeText={v => update({ companhia_ida: v })}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.departure_airport_label')}
              value={form.aeroporto_saida}
              onChangeText={v => update({ aeroporto_saida: v })}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.arrival_datetime_label')}
              value={form.chegada_data_hora}
              onChangeText={v => update({ chegada_data_hora: v })}
              placeholder={t('prontidao.form.field.datetime_placeholder')}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.return_flight_label')}
              value={form.voo_volta_numero}
              onChangeText={v => update({ voo_volta_numero: v })}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.return_airline_label')}
              value={form.companhia_volta}
              onChangeText={v => update({ companhia_volta: v })}
            />
            <TextFieldSimple
              label={t('prontidao.form.field.return_airport_label')}
              value={form.aeroporto_retorno}
              onChangeText={v => update({ aeroporto_retorno: v })}
            />
          </>
        )}
      </SectionCard>

      {missaoPermiteVeiculo && (
        <SectionCard title={t('prontidao.form.logistics_section.transport_title')}>
          <SwitchRow
            label={t('prontidao.form.field.own_transport_label')}
            value={form.transporte_proprio}
            onValueChange={v => update({ transporte_proprio: v })}
          />
          <TextFieldSimple
            label={t('prontidao.form.field.transport_notes_label')}
            value={form.transporte_obs}
            onChangeText={v => update({ transporte_obs: v })}
          />
        </SectionCard>
      )}

      <SectionCard title={t('prontidao.form.logistics_section.emergency_title')}>
        <TextFieldSimple
          label={t('prontidao.form.field.emergency_name_label')}
          value={form.emergencia_nome}
          onChangeText={v => update({ emergencia_nome: v })}
        />
        <SearchSelectModal
          label={t('prontidao.form.field.emergency_relation_label')}
          placeholder={t('prontidao.form.field.emergency_relation_placeholder')}
          value={form.emergencia_relacao}
          options={relationshipOptions}
          onChange={v => update({ emergencia_relacao: v })}
          searchPlaceholder={t('prontidao.form.field.search_relation_placeholder')}
        />
        <TextFieldSimple
          label={t('prontidao.form.field.emergency_phone_label')}
          value={form.emergencia_telefone}
          onChangeText={v => update({ emergencia_telefone: v })}
        />
        <SwitchRow
          label={t('prontidao.form.field.emergency_treatment_auth_label')}
          value={form.autorizacao_tratamento_emergencial}
          onValueChange={v => update({ autorizacao_tratamento_emergencial: v })}
        />
      </SectionCard>

      <SectionCard title={t('prontidao.form.logistics_equipment_section')}>
        <TextFieldSimple
          label={t('prontidao.form.field.ppe_equipment_label')}
          value={form.equipamentos_epi}
          onChangeText={v => update({ equipamentos_epi: v })}
          multiline
        />
        <TextFieldSimple
          label={t('prontidao.form.field.communication_equipment_label')}
          value={form.equipamentos_comunicacao}
          onChangeText={v => update({ equipamentos_comunicacao: v })}
          multiline
        />
        <TextFieldSimple
          label={t('prontidao.form.field.support_equipment_label')}
          value={form.equipamentos_apoio}
          onChangeText={v => update({ equipamentos_apoio: v })}
          multiline
        />
        <TextFieldSimple
          label={t('prontidao.form.field.technical_resources_label')}
          value={form.recursos_tecnicos}
          onChangeText={v => update({ recursos_tecnicos: v })}
          multiline
        />
        <TextFieldSimple
          label={t('prontidao.form.field.autonomy_days_label')}
          value={form.autonomia_dias}
          onChangeText={v => update({ autonomia_dias: v })}
        />
        <SwitchRow
          label={t('prontidao.form.field.equipment_responsibility_label')}
          value={form.declara_equipamentos_responsabilidade}
          onValueChange={v => update({ declara_equipamentos_responsabilidade: v })}
        />
      </SectionCard>
    </View>
  );
}

function StepMotivacao({
  form,
  update,
}: {
  form: FormState;
  update: (partial: Partial<FormState>) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const legalPracticeOptions: SelectOption[] = [
    { label: t('common.yes'), value: 'sim' },
    { label: t('common.no'), value: 'nao' },
    { label: t('prontidao.form.option.i_do_not_know'), value: 'nao_sei' },
  ];

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.motivation_info')}</Text>

      <TextFieldSimple
        label={t('prontidao.form.field.motivation_label')}
        value={form.motivacao}
        onChangeText={v => update({ motivacao: v })}
        placeholder={t('prontidao.form.field.motivation_placeholder')}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.mission_experience_label')}
        value={form.experiencia_missao}
        onChangeText={v => update({ experiencia_missao: v })}
        placeholder={t('prontidao.form.field.mission_experience_placeholder')}
        multiline
      />
      <SwitchRow
        label={t('prontidao.form.field.humanitarian_mission_before_label')}
        value={form.participou_missao_humanitaria}
        onValueChange={v => update({ participou_missao_humanitaria: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.real_disaster_before_label')}
        value={form.atuou_desastre_real}
        onValueChange={v => update({ atuou_desastre_real: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.skills_label')}
        value={form.habilidades}
        onChangeText={v => update({ habilidades: v })}
        placeholder={t('prontidao.form.field.skills_placeholder')}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.training_summary_label')}
        value={form.treinamentos_resumo}
        onChangeText={v => update({ treinamentos_resumo: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.practical_skills_label')}
        value={form.habilidades_praticas}
        onChangeText={v => update({ habilidades_praticas: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.simple_tasks_label')}
        value={form.tarefas_simples_disposto}
        onChangeText={v => update({ tarefas_simples_disposto: v })}
        multiline
      />
      <TextFieldSimple
        label={t('prontidao.form.field.specific_role_expectation_label')}
        value={form.expectativa_funcao_especifica}
        onChangeText={v => update({ expectativa_funcao_especifica: v })}
        multiline
      />
      <SearchSelectModal
        label={t('prontidao.form.field.legal_practice_abroad_label')}
        placeholder={t('prontidao.form.field.legal_practice_abroad_placeholder')}
        value={form.pode_atuar_legalmente_exterior}
        options={legalPracticeOptions}
        onChange={v => update({ pode_atuar_legalmente_exterior: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.accept_reassignment_label')}
        value={form.aceita_realocacao}
        onValueChange={v => update({ aceita_realocacao: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.lodging_restriction_label')}
        value={form.restricao_alojamento}
        onChangeText={v => update({ restricao_alojamento: v })}
        multiline
      />
      <SwitchRow
        label={t('prontidao.form.field.family_authorization_label')}
        value={form.autorizacao_familia}
        onValueChange={v => update({ autorizacao_familia: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.financial_condition_label')}
        value={form.condicao_financeira}
        onValueChange={v => update({ condicao_financeira: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.short_notice_label')}
        value={form.acionamento_curto_prazo}
        onValueChange={v => update({ acionamento_curto_prazo: v })}
      />
      <SwitchRow
        label={t('prontidao.form.field.migration_impediment_label')}
        value={form.impedimento_migratorio}
        onValueChange={v => update({ impedimento_migratorio: v })}
      />
      <TextFieldSimple
        label={t('prontidao.form.field.additional_obs_label')}
        value={form.observacoes_candidato}
        onChangeText={v => update({ observacoes_candidato: v })}
        placeholder={t('prontidao.form.field.additional_obs_placeholder')}
        multiline
      />
    </View>
  );
}

function StepAceites({
  eventoId,
  checked,
  onChange,
  onAceitesConfirmed,
}: {
  eventoId: number;
  checked: Record<string, boolean>;
  onChange: (checked: Record<string, boolean>) => void;
  onAceitesConfirmed: (tipos: string[]) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const lang = i18n.language ?? 'pt_BR';

  const { data: aceites = [], isLoading } = useQuery<AceiteConfig[]>({
    queryKey: ['prontidao', 'aceites', eventoId, lang],
    queryFn: () => prontidaoService.getAceitesPublicos(eventoId, lang),
    staleTime: 1000 * 60 * 10,
  });

  const toggle = (tipo: string): void => {
    onChange({ ...checked, [tipo]: !checked[tipo] });
  };

  const allMandatoryChecked = aceites
    .filter(a => a.obrigatorio)
    .every(a => checked[a.tipo_aceite]);

  useEffect((): void => {
    if (!isLoading && aceites.length === 0) {
      onAceitesConfirmed([]);
    }
  }, [isLoading, aceites.length, onAceitesConfirmed]);

  if (isLoading) {
    return (
      <View style={[styles.stepContent, aceitesStyles.center]}>
        <ActivityIndicator color={colors.brand.primary} />
      </View>
    );
  }

  if (aceites.length === 0) {
    return <View style={styles.stepContent} />;
  }

  const checkedTipos = aceites.filter(a => checked[a.tipo_aceite]).map(a => a.tipo_aceite);

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.aceites.intro')}</Text>

      {aceites.map(aceite => (
        <TouchableOpacity
          key={aceite.tipo_aceite}
          style={aceitesStyles.item}
          onPress={() => toggle(aceite.tipo_aceite)}
          activeOpacity={0.8}
        >
          <View style={aceitesStyles.checkbox}>
            {checked[aceite.tipo_aceite] && (
              <MaterialCommunityIcons name="check" size={14} color={colors.brand.primary} />
            )}
          </View>
          <View style={aceitesStyles.textBlock}>
            <Text style={aceitesStyles.text}>{aceite.texto}</Text>
            {aceite.obrigatorio && (
              <Text style={aceitesStyles.required}>{t('prontidao.aceites.required_label')}</Text>
            )}
          </View>
        </TouchableOpacity>
      ))}

      <Button
        label={t('prontidao.aceites.confirm_cta')}
        onPress={() => {
          if (!allMandatoryChecked) {
            Alert.alert(
              t('prontidao.aceites.error.title'),
              t('prontidao.aceites.error.body'),
            );

            return;
          }

          onAceitesConfirmed(checkedTipos);
        }}
        fullWidth
        style={{ marginTop: spacing.md }}
      />
    </View>
  );
}

function StepRevisao({
  form,
  internacional,
  eventoId,
  checked,
  onChange,
}: {
  form: FormState;
  internacional: boolean;
  eventoId: number;
  checked: Record<string, boolean>;
  onChange: (checked: Record<string, boolean>) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const lang = i18n.language ?? 'pt_BR';

  const { data: aceites = [] } = useQuery<AceiteConfig[]>({
    queryKey: ['prontidao', 'aceites', eventoId, lang],
    queryFn: () => prontidaoService.getAceitesPublicos(eventoId, lang),
    staleTime: 1000 * 60 * 10,
  });

  const legalPracticeLabel = form.pode_atuar_legalmente_exterior === 'sim'
    ? t('common.yes')
    : form.pode_atuar_legalmente_exterior === 'nao'
      ? t('common.no')
      : form.pode_atuar_legalmente_exterior === 'nao_sei'
        ? t('prontidao.form.option.i_do_not_know')
        : t('prontidao.form.summary.not_filled');

  const baseRows: [string, string][] = [
    [
      t('prontidao.form.field.full_name_label'),
      form.nome || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.whatsapp_label'),
      form.telefone || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.city_label'),
      [form.end_cidade, form.end_estado, form.end_pais].filter(Boolean).join(' / ')
        || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.summary.profession'),
      form.profissao || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.summary.availability'),
      form.disponibilidade_inicio
        ? `${formatDate(form.disponibilidade_inicio)} -> ${formatDate(form.disponibilidade_fim)}`
        : t('prontidao.form.summary.not_selected'),
    ],
    [
      t('prontidao.form.step_logistics'),
      [
        form.status_disponibilidade,
        form.permanencia_max_dias && `${form.permanencia_max_dias} ${t('prontidao.form.summary.days')}`,
        form.chegada_estimada && formatDate(form.chegada_estimada),
        form.partida_estimada && formatDate(form.partida_estimada),
        form.emergencia_nome,
      ].filter(Boolean).join(' - ') || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.outbound_flight_label'),
      [form.voo_ida_numero, form.companhia_ida, form.aeroporto_saida].filter(Boolean).join(' - ')
        || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.allergies_label'),
      form.alergias || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.blood_type_label'),
      form.tipo_sanguineo || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.declare_fit_risk_label'),
      form.declara_apto_risco ? t('common.yes') : t('common.no'),
    ],
    [
      t('prontidao.form.field.humanitarian_mission_before_label'),
      form.participou_missao_humanitaria ? t('common.yes') : t('common.no'),
    ],
    [
      t('prontidao.form.field.real_disaster_before_label'),
      form.atuou_desastre_real ? t('common.yes') : t('common.no'),
    ],
    [
      t('prontidao.form.field.autonomy_days_label'),
      form.autonomia_dias || t('prontidao.form.summary.not_filled'),
    ],
    [
      t('prontidao.form.field.legal_practice_abroad_label'),
      legalPracticeLabel,
    ],
    [
      t('prontidao.form.summary.motivation'),
      form.motivacao
        ? form.motivacao.slice(0, 80) + (form.motivacao.length > 80 ? '...' : '')
        : t('prontidao.form.summary.not_filled'),
    ],
  ];

  const internationalRows: [string, string][] = [
    [
      t('prontidao.form.summary.passport'),
      form.passaporte_numero
        ? `${form.passaporte_numero} (${formatMaybeDate(form.passaporte_validade, t('prontidao.form.summary.not_provided'))})`
        : t('prontidao.form.summary.not_provided'),
    ],
    [
      t('prontidao.form.summary.civp'),
      form.civp_numero || t('prontidao.form.summary.not_provided'),
    ],
    [
      t('prontidao.form.summary.travel_insurance'),
      form.tem_seguro_viagem
        ? [
            form.seguro_viagem_operadora,
            form.seguro_viagem_numero,
            formatMaybeDate(form.seguro_viagem_validade, ''),
          ].filter(Boolean).join(' - ') || t('prontidao.form.summary.not_provided')
        : t('prontidao.form.summary.no_insurance'),
    ],
    [
      t('prontidao.form.summary.vaccines'),
      [
        form.vacina_febre_amarela && t('prontidao.form.field.vaccine_yellow_fever'),
        form.vacina_hepatite_a && t('prontidao.form.field.vaccine_hepatitis_a'),
        form.vacina_hepatite_b && t('prontidao.form.field.vaccine_hepatitis_b'),
        form.vacina_tifoide && t('prontidao.form.field.vaccine_typhoid'),
        form.vacina_covid && t('prontidao.form.field.vaccine_covid19'),
      ]
        .filter(Boolean)
        .join(', ') || t('prontidao.form.summary.none_checked'),
    ],
  ];

  const rows = internacional
    ? [...internationalRows, ...baseRows]
    : baseRows;

  const requiredDocs: Array<{ tipo: string; reasonKey: string }> = internacional
    ? [
        { tipo: 'passaporte',            reasonKey: 'prontidao.doc.reason.passaporte' },
        { tipo: 'documento_identidade',  reasonKey: 'prontidao.doc.reason.documento_identidade' },
        { tipo: 'civp',                  reasonKey: 'prontidao.doc.reason.civp' },
        { tipo: 'seguro_viagem',         reasonKey: 'prontidao.doc.reason.seguro_viagem' },
        { tipo: 'atestado_medico_missao', reasonKey: 'prontidao.doc.reason.atestado_medico_missao' },
      ]
    : [{ tipo: 'atestado_medico_missao', reasonKey: 'prontidao.doc.reason.atestado_medico_missao' }];

  return (
    <View style={styles.stepContent}>
      <Text style={styles.stepInfo}>{t('prontidao.form.summary_info')}</Text>

      {rows.map(([label, value]) => (
        <View key={label} style={reviewStyles.row}>
          <Text style={reviewStyles.label}>{label}</Text>
          <Text style={reviewStyles.value}>{value}</Text>
        </View>
      ))}

      <View style={reviewStyles.docSection}>
        <Text style={reviewStyles.docSectionTitle}>{t('prontidao.doc.section_title')}</Text>
        <Text style={reviewStyles.docSectionInfo}>{t('prontidao.doc.section_info')}</Text>
        {requiredDocs.map(({ tipo, reasonKey }) => (
          <View key={tipo} style={reviewStyles.docItem}>
            <Text style={reviewStyles.docTipo}>
              {t(`prontidao.doc.tipo.${tipo}` as const, { defaultValue: tipo })}
            </Text>
            <Text style={reviewStyles.docReason}>{t(reasonKey as any)}</Text>
            <Text style={reviewStyles.docHint}>{t('prontidao.doc.file_hint')}</Text>
          </View>
        ))}
      </View>

      {aceites.length > 0 && (
        <View style={[reviewStyles.docSection, { marginTop: spacing.md }]}>
          <Text style={reviewStyles.docSectionTitle}>{t('prontidao.aceites.step_title')}</Text>
          <Text style={reviewStyles.docSectionInfo}>{t('prontidao.aceites.intro')}</Text>
          {aceites.map(aceite => (
            <TouchableOpacity
              key={aceite.tipo_aceite}
              style={[aceitesStyles.item, { marginVertical: 4, backgroundColor: colors.background.surface }]}
              onPress={() => onChange({ ...checked, [aceite.tipo_aceite]: !checked[aceite.tipo_aceite] })}
              activeOpacity={0.8}
            >
              <View style={aceitesStyles.checkbox}>
                {checked[aceite.tipo_aceite] && (
                  <MaterialCommunityIcons name="check" size={14} color={colors.brand.primary} />
                )}
              </View>
              <View style={aceitesStyles.textBlock}>
                <Text style={aceitesStyles.text}>{aceite.texto}</Text>
                {aceite.obrigatorio && (
                  <Text style={aceitesStyles.required}>{t('prontidao.aceites.required_label')}</Text>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Text style={styles.termsText}>{t('prontidao.form.submit_terms')}</Text>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────

export function MissaoVoluntarioFormScreen(): React.JSX.Element {
  const navigation  = useNavigation<any>();
  const route       = useRoute<RouteProp<ProntidaoStackParamList, 'MissaoForm'>>();
  const queryClient = useQueryClient();
  const { t }       = useTranslation();

  const eventoId     = route.params?.eventoId ?? 0;
  // Default to true so the legacy flow (no param) keeps showing all international fields
  const internacional = route.params?.internacional ?? true;

  // ── Step list is derived from the internacional flag ────────
  const stepKeys: StepKey[] = useMemo((): StepKey[] => {
    const base: StepKey[] = ['identidade', 'saude', 'disponibilidade', 'logistica', 'motivacao', 'aceites', 'revisao'];
    if (!internacional) {
      return base;
    }

    return ['identidade', 'saude', 'vacinas', 'disponibilidade', 'logistica', 'motivacao', 'aceites', 'revisao'];
  }, [internacional]);

  const totalSteps = stepKeys.length;

  const stepTitleKeys: Record<StepKey, string> = {
    identidade:      'prontidao.form.step_identity',
    saude:           'prontidao.form.step_health',
    vacinas:         'prontidao.form.step_vaccines',
    disponibilidade: 'prontidao.form.step_availability',
    logistica:       'prontidao.form.step_logistics',
    motivacao:       'prontidao.form.step_motivation',
    aceites:         'prontidao.aceites.step_title',
    revisao:         'prontidao.form.step_summary',
  };

  const [step, setStep]         = useState(route.params?.step ?? 1);
  const [form, setForm]         = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [prefillApplied, setPrefillApplied] = useState(false);
  const [documentos, setDocumentos] = useState<DocumentoCandidatura[]>([]);

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [step]);

  const update = useCallback(
    (partial: Partial<FormState>) => setForm(prev => ({ ...prev, ...partial })),
    [],
  );

  // ── Load existing candidatura for prefill ───────────────────
  const { data: candidaturaState } = useMinhaCandidaturaState(eventoId);
  const existingCandidatura = candidaturaState?.candidatura;
  const profileUsuario = candidaturaState?.usuario;
  const aceitesSalvos = useMemo(
    () => Array.from(new Set((candidaturaState?.aceites ?? [])
      .filter(aceite => aceite.aceito !== false)
      .map(aceite => aceite.tipo_aceite)
      .filter(Boolean))),
    [candidaturaState?.aceites],
  );

  const [checkedAceites, setCheckedAceites] = useState<Record<string, boolean>>({});

  const lang = i18n.language ?? 'pt_BR';
  const { data: aceitesList = [] } = useQuery<AceiteConfig[]>({
    queryKey: ['prontidao', 'aceites', eventoId, lang],
    queryFn: () => prontidaoService.getAceitesPublicos(eventoId, lang),
    staleTime: 1000 * 60 * 10,
  });

  useEffect((): void => {
    if (aceitesSalvos.length === 0) {
      return;
    }

    setCheckedAceites(prev => {
      const next = { ...prev };
      aceitesSalvos.forEach(tipo => {
        next[tipo] = true;
      });

      return next;
    });
  }, [aceitesSalvos]);

  // ── Profession options ───────────────────────────────────────
  const profissaoQuery = useQuery({
    queryKey: ['profissoes'],
    queryFn: listProfissoes,
    staleTime: 1000 * 60 * 60,
  });

  const profissaoOptions: SelectOption[] = (profissaoQuery.data ?? []).map(
    (p: Profissao) => ({ label: p.nome, value: p.nome }),
  );

  // ── Prefill from route params and loaded candidatura ────────
  useEffect((): void => {
    if (prefillApplied) {
      return;
    }

    const prefillUsuario = {
      ...(route.params?.prefillUsuario as Record<string, unknown> | undefined),
      ...(profileUsuario as Record<string, unknown> | undefined),
    };

    const hasData = prefillUsuario || existingCandidatura;
    if (!hasData) {
      return;
    }

    const candidatura = existingCandidatura as MissaoCandidatura | null | undefined;

    setForm(prev => ({
      ...prev,
      nome: (prefillUsuario?.nome as string | undefined) ?? prev.nome,
      cpf: (prefillUsuario?.cpf as string | undefined) ?? prev.cpf,
      email: (prefillUsuario?.email as string | undefined) ?? prev.email,
      telefone: (prefillUsuario?.telefone as string | undefined) ?? prev.telefone,
      data_nascimento: (prefillUsuario?.data_nascimento as string | undefined)
        ?? (prefillUsuario?.nascimento as string | undefined)
        ?? prev.data_nascimento,
      nacionalidade: (prefillUsuario?.nacionalidade as string | undefined) ?? prev.nacionalidade,
      estado_civil: (prefillUsuario?.estado_civil as string | undefined) ?? prev.estado_civil,
      end_cidade: (prefillUsuario?.end_cidade as string | undefined)
        ?? (prefillUsuario?.cidade as string | undefined)
        ?? prev.end_cidade,
      end_estado: (prefillUsuario?.end_estado as string | undefined)
        ?? (prefillUsuario?.estado as string | undefined)
        ?? prev.end_estado,
      end_pais: (prefillUsuario?.end_pais as string | undefined)
        ?? (prefillUsuario?.pais as string | undefined)
        ?? prev.end_pais,
      igreja_pista_regiao: (prefillUsuario?.igreja_pista_regiao as string | undefined) ?? prev.igreja_pista_regiao,
      lider_referencia_lgnd: (prefillUsuario?.lider_referencia_lgnd as string | undefined) ?? prev.lider_referencia_lgnd,
      idioma_nivel_espanhol: (prefillUsuario?.idioma_nivel_espanhol as string | undefined) ?? prev.idioma_nivel_espanhol,
      idioma_nivel_ingles: (prefillUsuario?.idioma_nivel_ingles as string | undefined) ?? prev.idioma_nivel_ingles,
      idiomas_outros: (prefillUsuario?.idiomas_outros as string | undefined) ?? prev.idiomas_outros,
      profissao: candidatura?.profissao
        ?? (prefillUsuario?.profissao as string | undefined)
        ?? prev.profissao,
      registro_profissional_tipo: (prefillUsuario?.registro_profissional_tipo as string | undefined) ?? prev.registro_profissional_tipo,
      registro_profissional_numero: (prefillUsuario?.registro_profissional_numero as string | undefined) ?? prev.registro_profissional_numero,
      registro_profissional_uf: (prefillUsuario?.registro_profissional_uf as string | undefined) ?? prev.registro_profissional_uf,
      passaporte_numero:         candidatura?.passaporte_numero         ?? prev.passaporte_numero,
      passaporte_validade:       candidatura?.passaporte_validade       ?? prev.passaporte_validade,
      civp_numero:               candidatura?.civp_numero               ?? prev.civp_numero,
      tem_seguro_viagem:         candidatura?.tem_seguro_viagem         ?? prev.tem_seguro_viagem,
      seguro_viagem_operadora:   candidatura?.seguro_viagem_operadora   ?? prev.seguro_viagem_operadora,
      seguro_viagem_numero:      candidatura?.seguro_viagem_numero      ?? prev.seguro_viagem_numero,
      seguro_viagem_validade:    candidatura?.seguro_viagem_validade    ?? prev.seguro_viagem_validade,
      disponibilidade_inicio:    candidatura?.disponibilidade_inicio    ?? prev.disponibilidade_inicio,
      disponibilidade_fim:       candidatura?.disponibilidade_fim       ?? prev.disponibilidade_fim,
      status_disponibilidade:    candidatura?.status_disponibilidade    ?? prev.status_disponibilidade,
      periodo_ida_inicio:        candidatura?.periodo_ida_inicio        ?? prev.periodo_ida_inicio,
      periodo_ida_fim:           candidatura?.periodo_ida_fim           ?? prev.periodo_ida_fim,
      permanencia_max_dias: candidatura?.permanencia_max_dias
        ? String(candidatura.permanencia_max_dias)
        : prev.permanencia_max_dias,
      retorno_limite:            candidatura?.retorno_limite            ?? prev.retorno_limite,
      pode_estender:             candidatura?.pode_estender             ?? prev.pode_estender,
      flexibilidade_rota:        candidatura?.flexibilidade_rota        ?? prev.flexibilidade_rota,
      passagem_comprada:         candidatura?.passagem_comprada         ?? prev.passagem_comprada,
      voo_ida_numero:            candidatura?.voo_ida_numero            ?? prev.voo_ida_numero,
      companhia_ida:             candidatura?.companhia_ida             ?? prev.companhia_ida,
      aeroporto_saida:           candidatura?.aeroporto_saida           ?? prev.aeroporto_saida,
      chegada_data_hora:         candidatura?.chegada_data_hora         ?? prev.chegada_data_hora,
      voo_volta_numero:          candidatura?.voo_volta_numero          ?? prev.voo_volta_numero,
      companhia_volta:           candidatura?.companhia_volta           ?? prev.companhia_volta,
      aeroporto_retorno:         candidatura?.aeroporto_retorno         ?? prev.aeroporto_retorno,
      habilidades:               candidatura?.habilidades               ?? prev.habilidades,
      experiencia_missao:        candidatura?.experiencia_missao        ?? prev.experiencia_missao,
      treinamentos_resumo:       candidatura?.treinamentos_resumo       ?? prev.treinamentos_resumo,
      habilidades_praticas:      candidatura?.habilidades_praticas      ?? prev.habilidades_praticas,
      participou_missao_humanitaria:
        candidatura?.participou_missao_humanitaria ?? prev.participou_missao_humanitaria,
      atuou_desastre_real:       candidatura?.atuou_desastre_real       ?? prev.atuou_desastre_real,
      tarefas_simples_disposto:  candidatura?.tarefas_simples_disposto  ?? prev.tarefas_simples_disposto,
      expectativa_funcao_especifica:
        candidatura?.expectativa_funcao_especifica ?? prev.expectativa_funcao_especifica,
      pode_atuar_legalmente_exterior:
        candidatura?.pode_atuar_legalmente_exterior ?? prev.pode_atuar_legalmente_exterior,
      aceita_realocacao:         candidatura?.aceita_realocacao         ?? prev.aceita_realocacao,
      restricao_alojamento:      candidatura?.restricao_alojamento      ?? prev.restricao_alojamento,
      autorizacao_familia:       candidatura?.autorizacao_familia       ?? prev.autorizacao_familia,
      condicao_financeira:       candidatura?.condicao_financeira       ?? prev.condicao_financeira,
      acionamento_curto_prazo:   candidatura?.acionamento_curto_prazo   ?? prev.acionamento_curto_prazo,
      impedimento_migratorio:    candidatura?.impedimento_migratorio    ?? prev.impedimento_migratorio,
      equipamentos_epi:          candidatura?.equipamentos_epi          ?? prev.equipamentos_epi,
      equipamentos_comunicacao:  candidatura?.equipamentos_comunicacao  ?? prev.equipamentos_comunicacao,
      equipamentos_apoio:        candidatura?.equipamentos_apoio        ?? prev.equipamentos_apoio,
      recursos_tecnicos:         candidatura?.recursos_tecnicos         ?? prev.recursos_tecnicos,
      autonomia_dias:            candidatura?.autonomia_dias            ?? prev.autonomia_dias,
      declara_equipamentos_responsabilidade:
        candidatura?.declara_equipamentos_responsabilidade ?? prev.declara_equipamentos_responsabilidade,
      motivacao:                 candidatura?.motivacao                 ?? prev.motivacao,
      saude_fisica_obs:          candidatura?.saude_fisica_obs          ?? prev.saude_fisica_obs,
      saude_emocional_obs:       candidatura?.saude_emocional_obs       ?? prev.saude_emocional_obs,
      restricao_alimentar:       candidatura?.restricao_alimentar       ?? prev.restricao_alimentar,
      medicamentos_missao:       candidatura?.medicamentos_missao       ?? prev.medicamentos_missao,
      eventos_medicos_graves:    candidatura?.eventos_medicos_graves    ?? prev.eventos_medicos_graves,
      condicao_respiratoria:     candidatura?.condicao_respiratoria     ?? prev.condicao_respiratoria,
      limitacao_fisica:          candidatura?.limitacao_fisica          ?? prev.limitacao_fisica,
      apto_caminhar:             candidatura?.apto_caminhar             ?? prev.apto_caminhar,
      apto_alojamento:           candidatura?.apto_alojamento           ?? prev.apto_alojamento,
      apto_baixa_sanitaria:      candidatura?.apto_baixa_sanitaria      ?? prev.apto_baixa_sanitaria,
      declara_apto_risco:        candidatura?.declara_apto_risco        ?? prev.declara_apto_risco,
      acompanhamento_psicologico: candidatura?.acompanhamento_psicologico ?? prev.acompanhamento_psicologico,
      medicacao_controlada:      candidatura?.medicacao_controlada      ?? prev.medicacao_controlada,
      historico_crise_emocional: candidatura?.historico_crise_emocional ?? prev.historico_crise_emocional,
      obedece_ordens_pressao:    candidatura?.obedece_ordens_pressao    ?? prev.obedece_ordens_pressao,
      ciente_sofrimento:         candidatura?.ciente_sofrimento         ?? prev.ciente_sofrimento,
      alergias: (prefillUsuario?.alergias as string | undefined) ?? prev.alergias,
      tipo_sanguineo: candidatura?.tipo_sanguineo
        ?? (prefillUsuario?.tipo_sanguineo as string | undefined)
        ?? prev.tipo_sanguineo,
      comorbidades: (prefillUsuario?.comorbidades as boolean | undefined) ?? prev.comorbidades,
      comorbidades_detalhe: (prefillUsuario?.comorbidades_detalhe as string | undefined) ?? prev.comorbidades_detalhe,
      cirurgias: (prefillUsuario?.cirurgias as boolean | undefined) ?? prev.cirurgias,
      cirurgias_detalhe: (prefillUsuario?.cirurgias_detalhe as string | undefined) ?? prev.cirurgias_detalhe,
      medicacao_continua: (prefillUsuario?.medicacao_continua as boolean | undefined) ?? prev.medicacao_continua,
      medicacao_continua_detalhe: (prefillUsuario?.medicacao_continua_detalhe as string | undefined) ?? prev.medicacao_continua_detalhe,
      vacina_febre_amarela:      candidatura?.vacina_febre_amarela      ?? prev.vacina_febre_amarela,
      vacina_hepatite_a:         candidatura?.vacina_hepatite_a         ?? prev.vacina_hepatite_a,
      vacina_hepatite_b:         candidatura?.vacina_hepatite_b         ?? prev.vacina_hepatite_b,
      vacina_tifoide:            candidatura?.vacina_tifoide            ?? prev.vacina_tifoide,
      vacina_covid:              candidatura?.vacina_covid              ?? prev.vacina_covid,
      observacoes_candidato:     candidatura?.observacoes_candidato     ?? prev.observacoes_candidato,
      chegada_estimada:          candidatura?.chegada_estimada          ?? prev.chegada_estimada,
      partida_estimada:          candidatura?.partida_estimada          ?? prev.partida_estimada,
      transporte_proprio:        candidatura?.transporte_proprio        ?? prev.transporte_proprio,
      transporte_obs:            candidatura?.transporte_obs            ?? prev.transporte_obs,
      emergencia_nome: candidatura?.emergencia_nome
        ?? (prefillUsuario?.contato_emerg_nome as string | undefined)
        ?? prev.emergencia_nome,
      emergencia_telefone: candidatura?.emergencia_telefone
        ?? (prefillUsuario?.contato_emerg_tel as string | undefined)
        ?? prev.emergencia_telefone,
      emergencia_relacao: candidatura?.emergencia_relacao
        ?? (prefillUsuario?.contato_emerg_parentesco as string | undefined)
        ?? prev.emergencia_relacao,
      autorizacao_tratamento_emergencial:
        candidatura?.autorizacao_tratamento_emergencial ?? prev.autorizacao_tratamento_emergencial,
    }));

    if (candidaturaState?.documentos?.length) {
      setDocumentos(candidaturaState.documentos);
    }

    setPrefillApplied(true);
  // Intentional: run once when data first arrives, not on every render.
  }, [existingCandidatura, profileUsuario, prefillApplied, route.params?.prefillUsuario, candidaturaState?.documentos]);

  // ── Save mutation (generic by eventoId) ──────────────────────
  const saveMutation = useSalvarCandidatura();

  const aceitesMutation = useMutation({
    mutationFn: (tipos: string[]) => prontidaoService.registrarAceites(eventoId, tipos),
  });

  const buildPayload = useCallback(
    (action?: 'salvar' | 'enviar'): Parameters<typeof saveMutation.mutateAsync>[0] => {
      // Only include international document fields when the mission requires them,
      // so we don't send empty strings to the backend unnecessarily.
      const internationalFields: Partial<MissaoCandidatura> = internacional
        ? {
            passaporte_numero:       form.passaporte_numero || undefined,
            passaporte_validade:     form.passaporte_validade || undefined,
            civp_numero:             form.civp_numero || undefined,
            tem_seguro_viagem:       form.tem_seguro_viagem,
            seguro_viagem_operadora: form.seguro_viagem_operadora || undefined,
            seguro_viagem_numero:    form.seguro_viagem_numero || undefined,
            seguro_viagem_validade:  form.seguro_viagem_validade || undefined,
            vacina_febre_amarela:         form.vacina_febre_amarela,
            vacina_hepatite_a:            form.vacina_hepatite_a,
            vacina_hepatite_b:            form.vacina_hepatite_b,
            vacina_tifoide:               form.vacina_tifoide,
            vacina_covid:                 form.vacina_covid,
          }
        : {};

      return {
        eventoId,
        action,
        nome:                   form.nome || undefined,
        cpf:                    form.cpf || undefined,
        email:                  form.email || undefined,
        telefone:               form.telefone || undefined,
        data_nascimento:        form.data_nascimento || undefined,
        nacionalidade:          form.nacionalidade || undefined,
        estado_civil:           form.estado_civil || undefined,
        end_cidade:             form.end_cidade || undefined,
        end_estado:             form.end_estado || undefined,
        end_pais:               form.end_pais || undefined,
        igreja_pista_regiao:    form.igreja_pista_regiao || undefined,
        lider_referencia_lgnd:  form.lider_referencia_lgnd || undefined,
        idioma_nivel_espanhol:  form.idioma_nivel_espanhol || undefined,
        idioma_nivel_ingles:    form.idioma_nivel_ingles || undefined,
        idiomas_outros:         form.idiomas_outros || undefined,
        profissao:              form.profissao || undefined,
        registro_profissional_tipo:   form.registro_profissional_tipo || undefined,
        registro_profissional_numero: form.registro_profissional_numero || undefined,
        registro_profissional_uf:     form.registro_profissional_uf || undefined,
        disponibilidade_inicio: form.disponibilidade_inicio || undefined,
        disponibilidade_fim:    form.disponibilidade_fim || undefined,
        status_disponibilidade: form.status_disponibilidade || undefined,
        periodo_ida_inicio:     form.periodo_ida_inicio || undefined,
        periodo_ida_fim:        form.periodo_ida_fim || undefined,
        permanencia_max_dias:   form.permanencia_max_dias ? Number(form.permanencia_max_dias) : undefined,
        retorno_limite:         form.retorno_limite || undefined,
        pode_estender:          form.pode_estender,
        flexibilidade_rota:     form.flexibilidade_rota,
        passagem_comprada:      form.passagem_comprada,
        voo_ida_numero:         form.voo_ida_numero || undefined,
        companhia_ida:          form.companhia_ida || undefined,
        aeroporto_saida:        form.aeroporto_saida || undefined,
        chegada_data_hora:      form.chegada_data_hora || undefined,
        voo_volta_numero:       form.voo_volta_numero || undefined,
        companhia_volta:        form.companhia_volta || undefined,
        aeroporto_retorno:      form.aeroporto_retorno || undefined,
        saude_fisica_obs:       form.saude_fisica_obs || undefined,
        saude_emocional_obs:    form.saude_emocional_obs || undefined,
        restricao_alimentar:    form.restricao_alimentar || undefined,
        tipo_sanguineo:         form.tipo_sanguineo || undefined,
        medicamentos_missao:    form.medicamentos_missao || undefined,
        eventos_medicos_graves: form.eventos_medicos_graves || undefined,
        condicao_respiratoria:  form.condicao_respiratoria || undefined,
        limitacao_fisica:       form.limitacao_fisica || undefined,
        apto_caminhar:          form.apto_caminhar,
        apto_alojamento:        form.apto_alojamento,
        apto_baixa_sanitaria:   form.apto_baixa_sanitaria,
        declara_apto_risco:     form.declara_apto_risco,
        acompanhamento_psicologico: form.acompanhamento_psicologico,
        medicacao_controlada:   form.medicacao_controlada,
        historico_crise_emocional: form.historico_crise_emocional,
        obedece_ordens_pressao: form.obedece_ordens_pressao,
        ciente_sofrimento:      form.ciente_sofrimento,
        alergias:               form.alergias || undefined,
        comorbidades:           form.comorbidades,
        comorbidades_detalhe:   form.comorbidades_detalhe || undefined,
        cirurgias:              form.cirurgias,
        cirurgias_detalhe:      form.cirurgias_detalhe || undefined,
        medicacao_continua:     form.medicacao_continua,
        medicacao_continua_detalhe: form.medicacao_continua_detalhe || undefined,
        chegada_estimada:       form.chegada_estimada || undefined,
        partida_estimada:       form.partida_estimada || undefined,
        transporte_proprio:     form.transporte_proprio,
        transporte_obs:         form.transporte_obs || undefined,
        emergencia_nome:        form.emergencia_nome || undefined,
        emergencia_telefone:    form.emergencia_telefone || undefined,
        emergencia_relacao:     form.emergencia_relacao || undefined,
        autorizacao_tratamento_emergencial: form.autorizacao_tratamento_emergencial,
        motivacao:              form.motivacao || undefined,
        experiencia_missao:     form.experiencia_missao || undefined,
        habilidades:            form.habilidades || undefined,
        treinamentos_resumo:    form.treinamentos_resumo || undefined,
        habilidades_praticas:   form.habilidades_praticas || undefined,
        participou_missao_humanitaria: form.participou_missao_humanitaria,
        atuou_desastre_real:    form.atuou_desastre_real,
        tarefas_simples_disposto: form.tarefas_simples_disposto || undefined,
        expectativa_funcao_especifica: form.expectativa_funcao_especifica || undefined,
        pode_atuar_legalmente_exterior: form.pode_atuar_legalmente_exterior || undefined,
        aceita_realocacao:      form.aceita_realocacao,
        restricao_alojamento:   form.restricao_alojamento || undefined,
        autorizacao_familia:    form.autorizacao_familia,
        condicao_financeira:    form.condicao_financeira,
        acionamento_curto_prazo: form.acionamento_curto_prazo,
        impedimento_migratorio: form.impedimento_migratorio,
        equipamentos_epi:       form.equipamentos_epi || undefined,
        equipamentos_comunicacao: form.equipamentos_comunicacao || undefined,
        equipamentos_apoio:     form.equipamentos_apoio || undefined,
        recursos_tecnicos:      form.recursos_tecnicos || undefined,
        autonomia_dias:         form.autonomia_dias || undefined,
        declara_equipamentos_responsabilidade: form.declara_equipamentos_responsabilidade,
        observacoes_candidato:  form.observacoes_candidato || undefined,
        ...internationalFields,
      };
    },
    [eventoId, form, internacional],
  );

  const handleNext = async (): Promise<void> => {
    const isLastStep = step >= totalSteps;

    if (!isLastStep) {
      setIsSaving(true);
      try {
        await saveMutation.mutateAsync(buildPayload('salvar'));
      } catch {
        // Checkpoint save — silently continue on error so the user isn't blocked
      } finally {
        setIsSaving(false);
      }

      setStep(s => s + 1);
      return;
    }

    // Final submit validations
    if (!form.motivacao.trim()) {
      Alert.alert(
        t('prontidao.form.error.motivation_required'),
        t('prontidao.form.error.motivation_required_body'),
      );
      return;
    }

    if (!form.disponibilidade_inicio || !form.disponibilidade_fim) {
      Alert.alert(
        t('prontidao.form.error.dates_required'),
        t('prontidao.form.error.dates_required_body'),
      );
      return;
    }

    if (!isIsoDate(form.disponibilidade_inicio) || !isIsoDate(form.disponibilidade_fim)) {
      Alert.alert(
        t('prontidao.form.error.dates_required'),
        t('prontidao.form.error.dates_invalid_body'),
      );
      return;
    }

    if (form.disponibilidade_inicio > form.disponibilidade_fim) {
      Alert.alert(
        t('prontidao.form.error.dates_required'),
        t('prontidao.form.error.dates_order_body'),
      );
      return;
    }

    if (internacional) {
      const internationalErrorKey = getInternationalValidationErrorKey(form);

      if (internationalErrorKey) {
        Alert.alert(
          t('prontidao.form.error.international_required'),
          t(internationalErrorKey),
        );
        return;
      }
    }

    const allMandatoryChecked = aceitesList
      .filter(a => a.obrigatorio)
      .every(a => checkedAceites[a.tipo_aceite]);

    if (!allMandatoryChecked) {
      Alert.alert(
        t('prontidao.aceites.error.title'),
        t('prontidao.aceites.error.body'),
      );
      return;
    }

    setIsSaving(true);
    try {
      const checkedTipos = aceitesList
        .filter(a => checkedAceites[a.tipo_aceite])
        .map(a => a.tipo_aceite);
      if (checkedTipos.length > 0) {
        await aceitesMutation.mutateAsync(checkedTipos);
      }

      await saveMutation.mutateAsync(buildPayload('enviar'));
      void queryClient.invalidateQueries({ queryKey: ['prontidao', 'candidatura', eventoId] });
      navigation.replace('MissaoStatus', { eventoId, internacional });
    } catch (error) {
      Alert.alert(
        t('common.error'),
        getApiErrorMessage(error) ?? t('prontidao.form.error.submit_failed'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAceitesConfirmed = useCallback(async (tipos: string[]): Promise<void> => {
    try {
      if (tipos.length > 0) {
        await aceitesMutation.mutateAsync(tipos);
      }

      setStep(s => s + 1);
    } catch {
      Alert.alert(t('common.error'), t('prontidao.aceites.error.save_failed'));
    }
  }, [aceitesMutation, t]);

  const handleBack = useCallback((): void => {
    if (step > 1) {
      setStep(s => s - 1);
    } else {
      navigation.goBack();
    }
  }, [step, navigation]);

  const handleExit = useCallback((): void => {
    Alert.alert(
      t('prontidao.form.exit_title'),
      t('prontidao.form.exit_message'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('prontidao.form.exit_confirm'), style: 'destructive', onPress: () => navigation.goBack() },
      ],
    );
  }, [navigation, t]);

  const currentStepKey = stepKeys[step - 1] ?? 'identidade';

  const renderStep = (): React.JSX.Element => {
    switch (currentStepKey) {
      case 'identidade':
        return (
          <StepIdentidade
            form={form}
            update={update}
            profissaoOptions={profissaoOptions}
            internacional={internacional}
            eventoId={eventoId}
            documentos={documentos}
            onDocumentUploaded={setDocumentos}
          />
        );
      case 'saude':
        return <StepSaude form={form} update={update} />;
      case 'vacinas':
        return <StepVacinas form={form} update={update} />;
      case 'disponibilidade':
        return <StepDisponibilidade form={form} update={update} eventoId={eventoId} />;
      case 'logistica':
        return (
          <StepLogistica
            form={form}
            update={update}
            missaoPermiteVeiculo={!!candidaturaState?.evento?.missao_permite_veiculo}
          />
        );
      case 'motivacao':
        return <StepMotivacao form={form} update={update} />;
      case 'aceites':
        return (
          <StepAceites
            eventoId={eventoId}
            checked={checkedAceites}
            onChange={setCheckedAceites}
            onAceitesConfirmed={handleAceitesConfirmed}
          />
        );
      case 'revisao':
        return (
          <StepRevisao
            form={form}
            internacional={internacional}
            eventoId={eventoId}
            checked={checkedAceites}
            onChange={setCheckedAceites}
          />
        );
    }
  };

  const screenTitle = t(stepTitleKeys[currentStepKey]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        title={screenTitle}
        onBack={handleBack}
        right={
          <TouchableOpacity onPress={handleExit} hitSlop={12} style={{ padding: spacing.xs }}>
            <MaterialCommunityIcons name="close" size={22} color={colors.text.muted} />
          </TouchableOpacity>
        }
      />

      <View style={styles.progressBar}>
        <View
          style={[styles.progressFill, { width: `${(step / totalSteps) * 100}%` as any }]}
        />
      </View>
      <Text style={styles.stepCounter}>
        {t('prontidao.form.step_counter', { step, total: totalSteps })}
      </Text>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {renderStep()}

        {currentStepKey !== 'aceites' && (
          <View style={styles.navRow}>
            {step > 1 && (
              <Button label={t('prontidao.form.back_btn')} onPress={handleBack} variant="ghost" />
            )}
            <Button
              label={
                step === totalSteps
                  ? t('prontidao.form.submit_cta')
                  : t('prontidao.form.next_btn')
              }
              onPress={handleNext}
              loading={isSaving}
              disabled={isSaving}
              variant={step === totalSteps ? 'primary' : 'secondary'}
              fullWidth={step === 1}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  progressBar: {
    height: 3,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 3,
    backgroundColor: colors.brand.primary,
    borderRadius: 2,
  },
  stepCounter: {
    color: colors.text.muted,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 6,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl ?? spacing.xl,
    gap: spacing.md,
  },
  stepContent: {
    gap: spacing.md,
  },
  stepInfo: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 22,
  },
  selectedRange: {
    color: colors.status.active,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  termsText: {
    color: colors.text.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});

const fieldStyles = StyleSheet.create({
  group: {
    gap: 6,
  },
  label: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
});

const sectionStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  description: {
    color: colors.text.secondary,
    fontSize: 13,
    lineHeight: 19,
  },
  content: {
    gap: spacing.md,
  },
});

const switchStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.primary,
    gap: spacing.md,
  },
  rowActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.background.elevated,
  },
  label: {
    color: colors.text.primary,
    fontSize: 15,
    flex: 1,
  },
});

const reviewStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  label: {
    color: colors.text.muted,
    fontSize: 13,
    flex: 1,
  },
  value: {
    color: colors.text.primary,
    fontSize: 13,
    flex: 2,
    textAlign: 'right',
  },
  docSection: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  docSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
  },
  docSectionInfo: {
    fontSize: 12,
    color: colors.text.muted,
  },
  docItem: {
    backgroundColor: colors.background.surface,
    borderRadius: 8,
    padding: spacing.sm,
    gap: 2,
  },
  docTipo: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  docReason: {
    fontSize: 12,
    color: colors.text.secondary,
  },
  docHint: {
    fontSize: 11,
    color: colors.text.muted,
    marginTop: 2,
  },
});

const docUploadStyles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    borderStyle: 'dashed',
  },
  buttonUploaded: {
    borderColor: colors.status.active,
    borderStyle: 'solid',
  },
  label: {
    fontSize: 14,
    color: colors.text.muted,
    flex: 1,
  },
  labelUploaded: {
    color: colors.status.active,
  },
});

const aceitesStyles = StyleSheet.create({
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 200,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  textBlock: {
    flex: 1,
    gap: 4,
  },
  text: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  required: {
    fontSize: 11,
    color: colors.brand.primary,
    fontWeight: '600',
  },
});
