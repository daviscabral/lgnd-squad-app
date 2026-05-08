import React, { useEffect, useMemo, useState } from 'react';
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
import {
  getDb, getProntuarioById, getAllEventos,
  type LocalProntuario, type LocalEvento,
  type ExtendedAtendimento,
} from '@/db/hakunaDb';
import { useHakunaStore } from '@/store/hakuna.store';
import { type Evento } from '@/store/evento.store';
import { EventSelector } from '@/components/ui/EventSelector';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

const SEM_MISSAO: Evento = { id: 0, nome: 'Sem missão específica', fase: 'em_andamento' };

function toEvento(ev: LocalEvento): Evento {
  return { id: ev.id, nome: ev.nome, fase: (ev.fase ?? 'em_andamento') as Evento['fase'] };
}

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaAtendimento'>;

// ── Constants ─────────────────────────────────────────────────────

const TIPOS = [
  { key: 'traumatico', label: 'Traumático' },
  { key: 'clinico', label: 'Clínico' },
  { key: 'psiquiatrico', label: 'Psiquiátrico' },
  { key: 'outro', label: 'Outros' },
] as const;

const MOTIVOS = [
  { key: 'avc', label: 'AVC' }, { key: 'convulsao', label: 'Convulsão' },
  { key: 'infec_resp', label: 'Infecção resp. aguda' }, { key: 'has', label: 'HAS' },
  { key: 'arritmia', label: 'Arritmia' }, { key: 'precordialgia', label: 'Precordialgia' },
  { key: 'hipoglicemia', label: 'Hipoglicemia' }, { key: 'hipotensao', label: 'Hipotensão' },
  { key: 'hemorragia', label: 'Hemorragia' }, { key: 'dor_abdominal', label: 'Dor abdominal' },
  { key: 'hiperglicemia', label: 'Hiperglicemia' }, { key: 'hipertermia', label: 'Hipertermia' },
  { key: 'caibras', label: 'Cãibras' }, { key: 'dispneia', label: 'Dispneia' },
  { key: 'desidratacao', label: 'Desidratação' }, { key: 'pcr', label: 'PCR' },
  { key: 'hipotermia', label: 'Hipotermia' }, { key: 'outros', label: 'Outros' },
];

const EXAME_REGIOES = [
  { key: 'cabeca', label: 'Cabeça' },
  { key: 'mucosas_pupilas', label: 'Mucosas / Pupilas' },
  { key: 'otoscopia', label: 'Otoscopia / Oroscopia' },
  { key: 'pescoco', label: 'Pescoço' },
  { key: 'torax', label: 'Tórax' },
  { key: 'ac_ap', label: 'AC / AP' },
  { key: 'abdomen', label: 'Abdômen' },
  { key: 'pelve', label: 'Pelve' },
  { key: 'mmss', label: 'MMSS' },
  { key: 'mmii', label: 'MMII' },
  { key: 'dorso', label: 'Dorso' },
];

// ── Helper components ──────────────────────────────────────────────

function Field({ label, value, onChangeText, placeholder, multiline, keyboardType }: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; multiline?: boolean; keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={[s.fieldInput, multiline && s.fieldMultiline]}
        value={value} onChangeText={onChangeText}
        placeholder={placeholder ?? ''} placeholderTextColor={colors.text.muted}
        multiline={multiline} keyboardType={keyboardType ?? 'default'} autoCorrect={false}
      />
    </View>
  );
}

function CheckRow({ label, value, onToggle }: { label: string; value: boolean; onToggle: () => void }) {
  return (
    <TouchableOpacity style={s.checkRow} onPress={onToggle} activeOpacity={0.7}>
      <MaterialCommunityIcons
        name={value ? 'checkbox-marked' : 'checkbox-blank-outline'}
        size={20} color={value ? colors.brand.primary : colors.border}
      />
      <Text style={[s.checkLabel, value && s.checkLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function RadioRow({ label, value, selected, onSelect }: {
  label: string; value: string; selected: string; onSelect: (v: string) => void;
}) {
  const active = selected === value;
  return (
    <TouchableOpacity style={s.checkRow} onPress={() => onSelect(value)} activeOpacity={0.7}>
      <MaterialCommunityIcons
        name={active ? 'radiobox-marked' : 'radiobox-blank'}
        size={20} color={active ? colors.brand.primary : colors.border}
      />
      <Text style={[s.checkLabel, active && s.checkLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function CollapsibleSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.section}>
      <TouchableOpacity style={s.collapseHeader} onPress={() => setOpen(o => !o)} activeOpacity={0.7}>
        <Text style={s.sectionTitle}>{title}</Text>
        <MaterialCommunityIcons
          name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.muted}
        />
      </TouchableOpacity>
      {open && <View style={s.collapseBody}>{children}</View>}
    </View>
  );
}

// ── Screen ─────────────────────────────────────────────────────────

export function HakunaAtendimentoScreen({ navigation, route }: Props) {
  const { prontuarioId } = route.params;
  const insets = useSafeAreaInsets();
  const { enqueue, selectedEventoId } = useHakunaStore();

  const [prontuario, setProntuario] = useState<LocalProntuario | null>(null);
  const [localEventos, setLocalEventos] = useState<LocalEvento[]>([]);
  const [eventoId, setEventoId] = useState<number>(selectedEventoId);

  const selectorEvents = useMemo<Evento[]>(
    () => [SEM_MISSAO, ...localEventos.map(toEvento)],
    [localEventos],
  );
  const [saving, setSaving] = useState(false);

  // ── Vitais básicos
  const [pa, setPa] = useState('');
  const [fc, setFc] = useState('');
  const [spo2, setSpo2] = useState('');
  const [temp, setTemp] = useState('');
  const [fr, setFr] = useState('');
  const [hgt, setHgt] = useState('');
  const [gcs, setGcs] = useState('');

  // ── Clínico
  const [queixa, setQueixa] = useState('');
  const [conduta, setConduta] = useState('');
  const [obs, setObs] = useState('');

  // ── Identificação clínica
  const [crm, setCrm] = useState('');
  const [tipo, setTipo] = useState('');
  const [tipoOutros, setTipoOutros] = useState('');
  const [motivos, setMotivos] = useState<Record<string, boolean>>({});
  const [motivoEsp, setMotivoEsp] = useState('');

  // ── Avaliação inicial
  const [avIni, setAvIni] = useState<Record<string, boolean>>({});

  // ── MARCH M
  const [marchMAusente, setMarchMAusente] = useState(false);
  const [marchMPresente, setMarchMPresente] = useState(false);
  const [marchMDesc, setMarchMDesc] = useState('');

  // ── MARCH A
  const [marchA, setMarchA] = useState<Record<string, boolean>>({});

  // ── MARCH R
  const [marchR, setMarchR] = useState<Record<string, boolean>>({});

  // ── MARCH C
  const [marchCPele, setMarchCPele] = useState<Record<string, boolean>>({});
  const [marchCPulso, setMarchCPulso] = useState<Record<string, boolean>>({});
  const [marchCPerfusao, setMarchCPerfusao] = useState('');
  const [marchCHemAusente, setMarchCHemAusente] = useState(false);
  const [marchCHemPresente, setMarchCHemPresente] = useState(false);
  const [marchCHemDesc, setMarchCHemDesc] = useState('');

  // ── MARCH H
  const [marchH, setMarchH] = useState<Record<string, boolean>>({});

  // ── Intervenções
  const [intMControle, setIntMControle] = useState(false);
  const [intMDesc, setIntMDesc] = useState('');
  const [intA, setIntA] = useState<Record<string, boolean>>({});
  const [intRO2, setIntRO2] = useState(false);
  const [intRO2Lmin, setIntRO2Lmin] = useState('');
  const [intR, setIntR] = useState<Record<string, boolean>>({});
  const [intCCompressoes, setIntCCompressoes] = useState(false);
  const [intCDesfibrilacao, setIntCDesfibrilacao] = useState(false);
  const [intCAvp, setIntCAvp] = useState(false);
  const [intCAvpDesc, setIntCAvpDesc] = useState('');
  const [intCCvc, setIntCCvc] = useState(false);
  const [intCCvcDesc, setIntCCvcDesc] = useState('');
  const [intH, setIntH] = useState<Record<string, boolean>>({});

  // ── Avaliação secundária
  const [avSecQueixas, setAvSecQueixas] = useState('');
  const [avSecSinais, setAvSecSinais] = useState('');
  const [avSecAlergias, setAvSecAlergias] = useState('');
  const [avSecMedicamentos, setAvSecMedicamentos] = useState('');
  const [avSecPassado, setAvSecPassado] = useState('');
  const [avSecLiquidos, setAvSecLiquidos] = useState('');
  const [avSecEvento, setAvSecEvento] = useState('');
  const [avSecRiscos, setAvSecRiscos] = useState('');

  // ── Exame físico
  const [exame, setExame] = useState<Record<string, { normal: boolean; obs: string }>>({});
  const [exameObs, setExameObs] = useState('');

  // ── Fechamento
  const [desfecho, setDesfecho] = useState('');
  const [encaminhamento, setEncaminhamento] = useState('');
  const [evolucao, setEvolucao] = useState('');
  const [avFech, setAvFech] = useState('');

  useEffect(() => {
    (async () => {
      const db = await getDb();
      const [p, evs] = await Promise.all([
        getProntuarioById(db, prontuarioId),
        getAllEventos(db),
      ]);
      setProntuario(p);
      setLocalEventos(evs);
    })();
  }, [prontuarioId]);

  function toggleRecord(setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>, key: string) {
    setter(prev => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleExameNormal(key: string) {
    setExame(prev => ({
      ...prev,
      [key]: { normal: !(prev[key]?.normal ?? true), obs: prev[key]?.obs ?? '' },
    }));
  }

  function setExameRegionObs(key: string, value: string) {
    setExame(prev => ({
      ...prev,
      [key]: { normal: prev[key]?.normal ?? true, obs: value },
    }));
  }

  function buildExtendedJson(): string {
    const ext: ExtendedAtendimento = {
      crm: crm.trim() || undefined,
      tipo_atendimento: tipo || undefined,
      tipo_atendimento_outros: tipo === 'outro' ? tipoOutros.trim() : undefined,
      motivos: Object.entries(motivos).filter(([, v]) => v).map(([k]) => k),
      motivo_especifique: motivoEsp.trim() || undefined,
      avaliacao_inicial: avIni,
      march_m: { ausente: marchMAusente, presente: marchMPresente, descricao: marchMDesc },
      march_a: marchA,
      march_r: marchR,
      march_c: {
        pele: marchCPele,
        pulso: marchCPulso,
        perfusao: marchCPerfusao,
        hemorragia_ausente: marchCHemAusente,
        hemorragia_presente: marchCHemPresente,
        hemorragia_desc: marchCHemDesc,
      },
      march_h: marchH,
      intervencoes: {
        m: { controle_hemorragia: intMControle, desc: intMDesc } as Record<string, boolean | string>,
        a: intA,
        r: { ...intR, o2: intRO2, o2_lmin: intRO2Lmin } as Record<string, boolean | string>,
        c: {
          compressoes: intCCompressoes, desfibrilacao: intCDesfibrilacao,
          avp: intCAvp, avp_desc: intCAvpDesc,
          cvc: intCCvc, cvc_desc: intCCvcDesc,
        } as Record<string, boolean | string>,
        h: intH,
      },
      avaliacao_secundaria: {
        queixas: avSecQueixas, sinais_sintomas: avSecSinais,
        alergias: avSecAlergias, medicamentos: avSecMedicamentos,
        passado_medico: avSecPassado, liquidos: avSecLiquidos,
        evento: avSecEvento, riscos: avSecRiscos,
      },
      exame_fisico: { ...exame, obs_gerais: exameObs },
      vitais: { fr: fr.trim(), hgt: hgt.trim(), gcs: gcs.trim() },
      desfecho: desfecho.trim() || undefined,
      encaminhamento: encaminhamento.trim() || undefined,
      evolucao: evolucao.trim() || undefined,
      avaliacao_fechamento: avFech.trim() || undefined,
    };
    return JSON.stringify(ext);
  }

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
        exercicio_id: null,
        evento_id: eventoId > 0 ? eventoId : null,
        queixa: queixa.trim(),
        conduta: conduta.trim(),
        pa: pa.trim(), fc: fc.trim(), spo2: spo2.trim(), temp: temp.trim(),
        obs: obs.trim(),
        extended_json: buildExtendedJson(),
        created_at: new Date().toISOString(),
        synced: 0,
      });
      Alert.alert(
        'Atendimento salvo',
        'Registrado localmente. Sincronize quando houver conexão.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o atendimento.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={s.container}
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Patient banner */}
        {prontuario && (
          <View style={s.patientBanner}>
            <MaterialCommunityIcons name="account" size={18} color={colors.text.secondary} />
            <View style={{ flex: 1 }}>
              <Text style={s.patientName}>{prontuario.nome}</Text>
              <Text style={s.patientSub}>
                {prontuario.tipo_sanguineo ? `Tipo ${prontuario.tipo_sanguineo}` : ''}
                {prontuario.nascimento ? ` • ${prontuario.nascimento}` : ''}
              </Text>
            </View>
            {prontuario.risco === 'elevado' && (
              <View style={s.riskBadge}><Text style={s.riskBadgeText}>RISCO</Text></View>
            )}
          </View>
        )}

        {/* Missão */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Missão <Text style={s.sectionOptional}>(opcional)</Text></Text>
          <EventSelector
            events={selectorEvents}
            selectedEventId={eventoId}
            onSelect={(ev) => setEventoId(ev.id)}
            title="Missão FIRE"
          />
        </View>

        {/* Tipo de atendimento + CRM */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Tipo de atendimento</Text>
          <View style={s.chipRow}>
            {TIPOS.map(t => (
              <TouchableOpacity
                key={t.key}
                style={[s.chip, tipo === t.key && s.chipSelected]}
                onPress={() => setTipo(t.key)}
              >
                <Text style={[s.chipText, tipo === t.key && s.chipTextSelected]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {tipo === 'outro' && (
            <Field label="Especifique" value={tipoOutros} onChangeText={setTipoOutros} placeholder="Descreva o tipo..." />
          )}
          <Field label="CRM / Responsável" value={crm} onChangeText={setCrm} placeholder="CRM ou nome do responsável" />
        </View>

        {/* Sinais vitais */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Sinais vitais</Text>
          <View style={s.vitalsGrid}>
            <View style={s.vitalsCell}><Field label="PA (mmHg)" value={pa} onChangeText={setPa} placeholder="120/80" /></View>
            <View style={s.vitalsCell}><Field label="FC (bpm)" value={fc} onChangeText={setFc} placeholder="72" keyboardType="decimal-pad" /></View>
            <View style={s.vitalsCell}><Field label="SpO₂ (%)" value={spo2} onChangeText={setSpo2} placeholder="98" keyboardType="decimal-pad" /></View>
            <View style={s.vitalsCell}><Field label="Temp (°C)" value={temp} onChangeText={setTemp} placeholder="36.5" keyboardType="decimal-pad" /></View>
            <View style={s.vitalsCell}><Field label="FR (irpm)" value={fr} onChangeText={setFr} placeholder="16" keyboardType="decimal-pad" /></View>
            <View style={s.vitalsCell}><Field label="HGT (mg/dL)" value={hgt} onChangeText={setHgt} placeholder="100" keyboardType="decimal-pad" /></View>
            <View style={s.vitalsCell}><Field label="GCS (Glasgow)" value={gcs} onChangeText={setGcs} placeholder="15" keyboardType="decimal-pad" /></View>
          </View>
        </View>

        {/* ── Motivo ── */}
        <CollapsibleSection title="Motivo do atendimento">
          <View style={s.checkGrid}>
            {MOTIVOS.map(m => (
              <View key={m.key} style={s.checkGridCell}>
                <CheckRow label={m.label} value={!!motivos[m.key]} onToggle={() => toggleRecord(setMotivos, m.key)} />
              </View>
            ))}
          </View>
          {motivos['outros'] && (
            <Field label="Especifique" value={motivoEsp} onChangeText={setMotivoEsp} placeholder="Descreva..." />
          )}
        </CollapsibleSection>

        {/* ── Avaliação inicial ── */}
        <CollapsibleSection title="Avaliação inicial">
          {[
            ['responsivo', 'Responsivo'], ['irresponsivo', 'Irresponsivo'],
            ['pulso_presente', 'Pulso presente'], ['pulso_ausente', 'Pulso ausente'],
            ['resp_presente', 'Respiração presente'], ['resp_ausente', 'Respiração ausente'],
          ].map(([k, l]) => (
            <CheckRow key={k} label={l} value={!!avIni[k]} onToggle={() => toggleRecord(setAvIni, k)} />
          ))}
        </CollapsibleSection>

        {/* ── MARCH ── */}
        <CollapsibleSection title="Avaliação primária — MARCH">
          <Text style={s.marchLetter}>M — Massive Hemorrhage</Text>
          <CheckRow label="Ausente" value={marchMAusente} onToggle={() => setMarchMAusente(v => !v)} />
          <CheckRow label="Presente" value={marchMPresente} onToggle={() => setMarchMPresente(v => !v)} />
          {marchMPresente && <Field label="Descreva" value={marchMDesc} onChangeText={setMarchMDesc} multiline placeholder="Hemorragia..." />}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>A — Airway / C-Spine</Text>
          {[
            ['livre', 'Via aérea livre'], ['obstrucao_parcial', 'Obstrução parcial'],
            ['obstrucao_total', 'Obstrução total'], ['corp_estranho', 'Corpo estranho'],
            ['broncoaspiracao', 'Broncoaspiração'], ['edema_glote', 'Edema de glote'],
            ['trm_pos', 'TRM positivo'], ['trm_neg', 'TRM negativo'],
          ].map(([k, l]) => (
            <CheckRow key={k} label={l} value={!!marchA[k]} onToggle={() => toggleRecord(setMarchA, k)} />
          ))}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>R — Respiration</Text>
          {[
            ['regular', 'Regular'], ['irregular', 'Irregular'],
            ['desconforto', 'Desconforto respiratório'], ['esforco', 'Esforço respiratório'],
            ['parada', 'Parada respiratória'], ['gasping', 'Gasping'],
            ['exp_normal', 'Expansibilidade normal'], ['exp_superficial', 'Expansibilidade superficial'],
            ['exp_assimetrica', 'Expansibilidade assimétrica'],
          ].map(([k, l]) => (
            <CheckRow key={k} label={l} value={!!marchR[k]} onToggle={() => toggleRecord(setMarchR, k)} />
          ))}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>C — Circulation</Text>
          <Text style={s.marchSub}>Pele</Text>
          {[['normal','Normal'],['quente','Quente'],['fria','Fria'],['seca','Seca'],['umida','Úmida'],['cianotica','Cianótica']].map(([k,l]) => (
            <CheckRow key={k} label={l} value={!!marchCPele[k]} onToggle={() => toggleRecord(setMarchCPele, k)} />
          ))}
          <Text style={[s.marchSub, { marginTop: spacing.sm }]}>Pulso</Text>
          {[['regular','Regular'],['irregular','Irregular'],['fino','Fino'],['cheio','Cheio'],['ausente','Ausente']].map(([k,l]) => (
            <CheckRow key={k} label={l} value={!!marchCPulso[k]} onToggle={() => toggleRecord(setMarchCPulso, k)} />
          ))}
          <Text style={[s.marchSub, { marginTop: spacing.sm }]}>Perfusão</Text>
          <RadioRow label="Normal" value="normal" selected={marchCPerfusao} onSelect={setMarchCPerfusao} />
          <RadioRow label="Lentificada" value="lentificada" selected={marchCPerfusao} onSelect={setMarchCPerfusao} />
          <Text style={[s.marchSub, { marginTop: spacing.sm }]}>Hemorragia</Text>
          <CheckRow label="Ausente" value={marchCHemAusente} onToggle={() => setMarchCHemAusente(v => !v)} />
          <CheckRow label="Presente" value={marchCHemPresente} onToggle={() => setMarchCHemPresente(v => !v)} />
          {marchCHemPresente && <Field label="Descreva" value={marchCHemDesc} onChangeText={setMarchCHemDesc} multiline placeholder="Descreva a hemorragia..." />}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>H — Hypothermia / Hyperthermia / Evacuation</Text>
          {[['hipotermia','Hipotermia'],['hipertermia','Hipertermia'],['evacuacao','Evacuação']].map(([k,l]) => (
            <CheckRow key={k} label={l} value={!!marchH[k]} onToggle={() => toggleRecord(setMarchH, k)} />
          ))}
        </CollapsibleSection>

        {/* ── Intervenções ── */}
        <CollapsibleSection title="Intervenções realizadas">
          <Text style={s.marchLetter}>M</Text>
          <CheckRow label="Controle de hemorragia" value={intMControle} onToggle={() => setIntMControle(v => !v)} />
          {intMControle && <Field label="Descreva" value={intMDesc} onChangeText={setIntMDesc} multiline placeholder="Como foi realizado..." />}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>A</Text>
          {[
            ['desobstrucao', 'Desobstrução de via aérea'], ['canula', 'Cânula orofaríngea'],
            ['iot', 'IOT'], ['mascara_laringea', 'Máscara laríngea'],
            ['cricotireoidostomia', 'Cricotireoidostomia'],
          ].map(([k, l]) => (
            <CheckRow key={k} label={l} value={!!intA[k]} onToggle={() => toggleRecord(setIntA, k)} />
          ))}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>R</Text>
          <CheckRow label="O₂ suplementar" value={intRO2} onToggle={() => setIntRO2(v => !v)} />
          {intRO2 && <Field label="L/min" value={intRO2Lmin} onChangeText={setIntRO2Lmin} keyboardType="decimal-pad" placeholder="ex: 4" />}
          {[
            ['iot', 'IOT'], ['drenagem_toracica', 'Drenagem torácica'],
            ['descompressao', 'Descompressão torácica de alívio'], ['curativo_3_pontos', 'Curativo três pontos'],
          ].map(([k, l]) => (
            <CheckRow key={k} label={l} value={!!intR[k]} onToggle={() => toggleRecord(setIntR, k)} />
          ))}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>C</Text>
          <CheckRow label="Compressões torácicas" value={intCCompressoes} onToggle={() => setIntCCompressoes(v => !v)} />
          <CheckRow label="Desfibrilação / cardioversão" value={intCDesfibrilacao} onToggle={() => setIntCDesfibrilacao(v => !v)} />
          <CheckRow label="AVP" value={intCAvp} onToggle={() => setIntCAvp(v => !v)} />
          {intCAvp && <Field label="Acesso venoso periférico" value={intCAvpDesc} onChangeText={setIntCAvpDesc} placeholder="Calibre, local..." />}
          <CheckRow label="CVC" value={intCCvc} onToggle={() => setIntCCvc(v => !v)} />
          {intCCvc && <Field label="Acesso venoso central" value={intCCvcDesc} onChangeText={setIntCCvcDesc} placeholder="Via, local..." />}

          <Text style={[s.marchLetter, { marginTop: spacing.md }]}>H</Text>
          {[['aquecimento','Aquecimento'],['resfriamento','Resfriamento'],['evacuacao','Evacuação']].map(([k,l]) => (
            <CheckRow key={k} label={l} value={!!intH[k]} onToggle={() => toggleRecord(setIntH, k)} />
          ))}
        </CollapsibleSection>

        {/* ── Avaliação secundária ── */}
        <CollapsibleSection title="Avaliação secundária">
          <Field label="Queixas" value={avSecQueixas} onChangeText={setAvSecQueixas} multiline placeholder="Queixas relatadas..." />
          <Field label="Sinais e sintomas" value={avSecSinais} onChangeText={setAvSecSinais} multiline placeholder="Sinais e sintomas observados..." />
          <Field label="Alergias" value={avSecAlergias} onChangeText={setAvSecAlergias} placeholder="Alergias conhecidas..." />
          <Field label="Medicamentos em uso" value={avSecMedicamentos} onChangeText={setAvSecMedicamentos} multiline placeholder="Medicamentos em uso..." />
          <Field label="Passado médico / AP" value={avSecPassado} onChangeText={setAvSecPassado} multiline placeholder="Antecedentes pessoais..." />
          <Field label="Líquidos" value={avSecLiquidos} onChangeText={setAvSecLiquidos} placeholder="Ingestão, perdas..." />
          <Field label="Evento" value={avSecEvento} onChangeText={setAvSecEvento} multiline placeholder="Contexto do evento..." />
          <Field label="Riscos" value={avSecRiscos} onChangeText={setAvSecRiscos} placeholder="Fatores de risco..." />
        </CollapsibleSection>

        {/* Clínico */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Clínico</Text>
          <Field label="Queixa principal" value={queixa} onChangeText={setQueixa} multiline placeholder="Descreva a queixa..." />
          <Field label="Conduta" value={conduta} onChangeText={setConduta} multiline placeholder="Descreva a conduta tomada..." />
        </View>

        {/* ── Exame físico ── */}
        <CollapsibleSection title="Exame físico">
          {EXAME_REGIOES.map(r => {
            const normal = exame[r.key]?.normal ?? true;
            const regObs = exame[r.key]?.obs ?? '';
            return (
              <View key={r.key} style={s.exameRow}>
                <View style={s.exameHeader}>
                  <Text style={s.exameLabel}>{r.label}</Text>
                  <TouchableOpacity
                    style={[s.exameToggle, normal && s.exameToggleNormal]}
                    onPress={() => toggleExameNormal(r.key)}
                  >
                    <Text style={[s.exameToggleText, normal && s.exameToggleTextNormal]}>
                      {normal ? 'Normal' : 'Alterado'}
                    </Text>
                  </TouchableOpacity>
                </View>
                {!normal && (
                  <TextInput
                    style={s.exameInput}
                    value={regObs}
                    onChangeText={(v) => setExameRegionObs(r.key, v)}
                    placeholder="Descreva a alteração..."
                    placeholderTextColor={colors.text.muted}
                    autoCorrect={false}
                  />
                )}
              </View>
            );
          })}
          <Field label="Observações gerais" value={exameObs} onChangeText={setExameObs} multiline placeholder="Observações gerais do exame..." />
        </CollapsibleSection>

        {/* ── Evolução e desfecho ── */}
        <CollapsibleSection title="Evolução e desfecho">
          <Field label="Avaliação clínica" value={avFech} onChangeText={setAvFech} multiline placeholder="Avaliação do responsável..." />
          <Field label="Evolução" value={evolucao} onChangeText={setEvolucao} multiline placeholder="Evolução do quadro..." />
          <View style={s.section}>
            <Text style={s.sectionTitle}>Desfecho</Text>
            {[
              ['alta_local', 'Alta local'], ['encaminhado_upa', 'Encaminhado UPA'],
              ['encaminhado_hospital', 'Encaminhado hospital'], ['samu_acionado', 'SAMU acionado'],
              ['obito', 'Óbito'], ['outros', 'Outros'],
            ].map(([k, l]) => (
              <RadioRow key={k} label={l} value={k} selected={desfecho} onSelect={setDesfecho} />
            ))}
          </View>
          <Field label="Encaminhamento" value={encaminhamento} onChangeText={setEncaminhamento} placeholder="Local ou serviço de referência..." />
        </CollapsibleSection>

        {/* Observações */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Observações <Text style={s.sectionOptional}>(espelhadas no prontuário)</Text></Text>
          <Field label="" value={obs} onChangeText={setObs} multiline placeholder="Obs adicionais..." />
        </View>

        <TouchableOpacity
          style={[s.saveButton, saving && s.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <MaterialCommunityIcons name="content-save" size={20} color={colors.text.primary} />
          <Text style={s.saveButtonText}>{saving ? 'Salvando...' : 'Salvar atendimento offline'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ──────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.md },

  patientBanner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.background.surface, borderRadius: 10,
    padding: spacing.md, marginBottom: spacing.md,
  },
  patientName: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  patientSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  riskBadge: { backgroundColor: colors.status.critical, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  riskBadgeText: { fontSize: 10, fontWeight: '700', color: colors.text.primary },

  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: colors.text.secondary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: spacing.sm,
  },
  sectionOptional: { fontWeight: '400', textTransform: 'none' },

  option: {
    padding: spacing.sm, borderRadius: 8, borderWidth: 1,
    borderColor: colors.border, marginBottom: spacing.xs,
  },
  optionSelected: { borderColor: colors.brand.primary, backgroundColor: 'rgba(200,16,46,0.08)' },
  optionText: { fontSize: 14, color: colors.text.primary },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: {
    paddingHorizontal: spacing.sm, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: colors.border,
  },
  chipSelected: { borderColor: colors.brand.primary, backgroundColor: 'rgba(200,16,46,0.12)' },
  chipText: { fontSize: 13, color: colors.text.secondary },
  chipTextSelected: { color: colors.text.primary, fontWeight: '600' },

  vitalsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  vitalsCell: { width: '47%' },

  field: { marginBottom: spacing.sm },
  fieldLabel: { fontSize: 12, color: colors.text.secondary, marginBottom: 4, fontWeight: '600' },
  fieldInput: {
    backgroundColor: colors.background.surface, borderRadius: 8,
    borderWidth: 1, borderColor: colors.border,
    padding: spacing.sm, fontSize: 14, color: colors.text.primary,
  },
  fieldMultiline: { minHeight: 72, textAlignVertical: 'top' },

  collapseHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  collapseBody: { paddingTop: spacing.xs },

  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: 5 },
  checkLabel: { fontSize: 14, color: colors.text.secondary, flex: 1 },
  checkLabelActive: { color: colors.text.primary },

  checkGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  checkGridCell: { width: '50%' },

  marchLetter: { fontSize: 12, fontWeight: '700', color: colors.brand.primary, marginBottom: spacing.xs, letterSpacing: 0.4 },
  marchSub: { fontSize: 11, fontWeight: '600', color: colors.text.muted, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 },

  exameRow: { marginBottom: spacing.sm },
  exameHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  exameLabel: { fontSize: 14, color: colors.text.primary, flex: 1 },
  exameToggle: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
    borderWidth: 1, borderColor: colors.status.critical, backgroundColor: 'rgba(255,68,68,0.1)',
  },
  exameToggleNormal: { borderColor: colors.status.active, backgroundColor: 'rgba(0,200,81,0.1)' },
  exameToggleText: { fontSize: 11, fontWeight: '700', color: colors.status.critical },
  exameToggleTextNormal: { color: colors.status.active },
  exameInput: {
    backgroundColor: colors.background.surface, borderRadius: 8,
    borderWidth: 1, borderColor: colors.border,
    padding: spacing.sm, fontSize: 14, color: colors.text.primary,
  },

  saveButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm, backgroundColor: colors.brand.primary,
    borderRadius: 10, padding: spacing.md, marginTop: spacing.sm,
  },
  saveButtonDisabled: { opacity: 0.4 },
  saveButtonText: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
});
