import React, { useCallback, useState } from 'react';
import {
  Image,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { API_URL } from '@/config/api';
import { useAuthStore } from '@/store/auth.store';
import { useUserTimezone } from '@/hooks/useUserTimezone';
import { formatDate, formatDateTime } from '@/utils/date';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import {
  getDb,
  getProntuarioById,
  getAtendimentosForProntuario,
  getHakunaUserById,
  type LocalProntuario,
  type LocalAtendimento,
  type MedicalData,
} from '@/db/hakunaDb';
import type { HakunaStackParamList } from '@/navigation/HakunaNavigator';

type Props = NativeStackScreenProps<HakunaStackParamList, 'HakunaProntuario'>;

function resolvePhotoUrl(path: string | null | undefined): string | null {
  const raw = (path ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const baseUrl = API_URL.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function RiskBanner({ risco, riscoLabel, imc }: { risco: string | null; riscoLabel: string | null; imc: number | null }) {
  const isHigh = risco === 'elevado';
  return (
    <View style={[styles.riskBanner, isHigh ? styles.riskBannerHigh : styles.riskBannerLow]}>
      <MaterialCommunityIcons
        name={isHigh ? 'alert' : 'shield-check'}
        size={20}
        color={isHigh ? colors.status.critical : colors.status.active}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.riskLabel}>{riscoLabel ?? (isHigh ? 'Risco elevado' : 'Sem risco elevado')}</Text>
        {imc != null && <Text style={styles.riskSub}>IMC {imc.toFixed(1)}</Text>}
      </View>
    </View>
  );
}

function ComorbidityList({ medical }: { medical: MedicalData }) {
  const conditions: string[] = [];
  if (medical.hipertensao) conditions.push(`Hipertensão${medical.hipertensao_detalhe ? `: ${medical.hipertensao_detalhe}` : ''}`);
  if (medical.diabetes) conditions.push(`Diabetes${medical.diabetes_detalhe ? `: ${medical.diabetes_detalhe}` : ''}`);
  if (medical.cardiopatia) conditions.push(`Cardiopatia${medical.cardiopatia_detalhe ? `: ${medical.cardiopatia_detalhe}` : ''}`);
  if (medical.asma) conditions.push(`Asma/DPOC${medical.asma_detalhe ? `: ${medical.asma_detalhe}` : ''}`);
  if (medical.epilepsia) conditions.push(`Epilepsia${medical.epilepsia_detalhe ? `: ${medical.epilepsia_detalhe}` : ''}`);
  if (medical.alergias) conditions.push(`Alergias${medical.alergias_detalhe ? `: ${medical.alergias_detalhe}` : ''}`);
  if (medical.cirurgias) conditions.push(`Cirurgias${medical.cirurgias_detalhe ? `: ${medical.cirurgias_detalhe}` : ''}`);
  if (medical.medicamentos) conditions.push(`Medicamentos${medical.medicamentos_detalhe ? `: ${medical.medicamentos_detalhe}` : ''}`);
  if (medical.outras) conditions.push(`Outras${medical.outras_detalhe ? `: ${medical.outras_detalhe}` : ''}`);

  if (conditions.length === 0) {
    return <Text style={styles.noConditions}>Nenhuma comorbidade registrada.</Text>;
  }

  return (
    <>
      {conditions.map((c, i) => (
        <View key={i} style={styles.conditionRow}>
          <MaterialCommunityIcons name="circle-small" size={16} color={colors.brand.accent} />
          <Text style={styles.conditionText}>{c}</Text>
        </View>
      ))}
    </>
  );
}

function AtendimentoCard({ a }: { a: LocalAtendimento }) {
  const tz = useUserTimezone();
  const date = a.created_at ? formatDateTime(a.created_at, tz) : '—';
  const contextLabel = a.exercicio_nome ?? a.evento_nome ?? null;
  return (
    <View style={styles.atendimentoCard}>
      <View style={styles.atendimentoHeader}>
        <Text style={styles.atendimentoDate}>{date}</Text>
        {contextLabel && (
          <Text style={styles.atendimentoEx}>{contextLabel}</Text>
        )}
      </View>
      {a.hakuna_nome && <Text style={styles.atendimentoHakuna}>por {a.hakuna_nome}</Text>}
      {a.queixa && <InfoRow label="Queixa" value={a.queixa} />}
      {a.conduta && <InfoRow label="Conduta" value={a.conduta} />}
      <View style={styles.vitalsRow}>
        {a.pa && <Text style={styles.vital}>PA {a.pa}</Text>}
        {a.fc && <Text style={styles.vital}>FC {a.fc}</Text>}
        {a.spo2 && <Text style={styles.vital}>SpO₂ {a.spo2}</Text>}
        {a.temp && <Text style={styles.vital}>T {a.temp}</Text>}
      </View>
      {a.obs && <Text style={styles.atendimentoObs}>{a.obs}</Text>}
    </View>
  );
}

export function HakunaProntuarioScreen({ navigation, route }: Props) {
  const { prontuarioId } = route.params;
  const insets = useSafeAreaInsets();
  const authUser = useAuthStore((state) => state.user);
  const [prontuario, setProntuario] = useState<LocalProntuario | null>(null);
  const [atendimentos, setAtendimentos] = useState<LocalAtendimento[]>([]);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const db = await getDb();
        const p = await getProntuarioById(db, prontuarioId);
        const as = await getAtendimentosForProntuario(db, prontuarioId);
        const u = p ? await getHakunaUserById(db, p.usuario_id) : null;
        if (active) {
          setProntuario(p);
          setAtendimentos(as);
          const localPhoto = resolvePhotoUrl(u?.foto);
          const currentUserPhoto = p?.usuario_id === authUser?.id
            ? resolvePhotoUrl(authUser?.foto)
            : null;
          setFotoUrl(localPhoto ?? currentUserPhoto);
        }
      })();
      return () => { active = false; };
    }, [prontuarioId, authUser?.id, authUser?.foto]),
  );

  if (!prontuario) {
    return (
      <View style={styles.container}>
        <View style={styles.notFound}>
          <MaterialCommunityIcons name="account-question" size={48} color={colors.text.muted} />
          <Text style={styles.notFoundText}>Prontuário não encontrado localmente.</Text>
        </View>
      </View>
    );
  }

  const medical: MedicalData = prontuario.medical_json
    ? JSON.parse(prontuario.medical_json)
    : {};

  const dobLabel = prontuario.nascimento
    ? formatDate(prontuario.nascimento)
    : null;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {/* Patient header */}
        <View style={styles.patientHeader}>
          {fotoUrl ? (
            <Image
              source={{ uri: fotoUrl }}
              style={styles.avatar}
              onError={() => setFotoUrl(null)}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarInitial}>
                {(prontuario.nome[0] ?? '?').toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.patientName}>{prontuario.nome}</Text>
            {prontuario.cpf && <Text style={styles.patientSub}>CPF {prontuario.cpf}</Text>}
            {dobLabel && <Text style={styles.patientSub}>Nasc. {dobLabel}</Text>}
          </View>
          {prontuario.tipo_sanguineo && (
            <View style={styles.bloodType}>
              <Text style={styles.bloodTypeText}>{prontuario.tipo_sanguineo}</Text>
            </View>
          )}
        </View>

        <RiskBanner risco={prontuario.risco} riscoLabel={prontuario.risco_label} imc={prontuario.imc} />

        <View style={styles.body}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('HakunaCreateProntuario', { prontuarioId })}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="file-document-edit-outline" size={18} color={colors.text.primary} />
            <Text style={styles.editButtonText}>Editar prontuário</Text>
          </TouchableOpacity>

          <Section title="Contatos de emergência">
            <InfoRow label="Contato" value={prontuario.emerg_nome} />
            <InfoRow label="Tel." value={prontuario.emerg_tel} />
            <InfoRow label="Cônjuge" value={prontuario.esposa_nome} />
            <InfoRow label="Tel." value={prontuario.esposa_tel} />
          </Section>

          <Section title="Plano de saúde">
            <InfoRow label="Plano" value={prontuario.plano_nome} />
            <InfoRow label="Número" value={prontuario.plano_numero} />
            <InfoRow label="SUS" value={prontuario.sus_numero} />
          </Section>

          <Section title="Dados físicos">
            <InfoRow label="Peso" value={medical.peso ? `${medical.peso} kg` : null} />
            <InfoRow label="Altura" value={medical.altura ? `${medical.altura} m` : null} />
          </Section>

          <Section title="Comorbidades">
            <ComorbidityList medical={medical} />
          </Section>

          {medical.observacoes && (
            <Section title="Observações do prontuário">
              <Text style={styles.obsText}>{medical.observacoes}</Text>
            </Section>
          )}

          <Section title={`Atendimentos (${atendimentos.length})`}>
            {atendimentos.length === 0 ? (
              <Text style={styles.noConditions}>Nenhum atendimento registrado.</Text>
            ) : (
              atendimentos.map((a) => <AtendimentoCard key={a.id} a={a} />)
            )}
          </Section>
        </View>
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { bottom: insets.bottom + spacing.md }]}
        onPress={() => navigation.navigate('HakunaAtendimento', { prontuarioId })}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name="plus" size={22} color={colors.text.primary} />
        <Text style={styles.fabText}>Registrar atendimento</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  notFoundText: { fontSize: 14, color: colors.text.secondary, textAlign: 'center' },

  patientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background.surface,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarInitial: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  patientName: { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  patientSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  bloodType: {
    backgroundColor: colors.brand.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bloodTypeText: { fontSize: 16, fontWeight: '700', color: colors.text.primary },

  riskBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  riskBannerHigh: { backgroundColor: 'rgba(255,68,68,0.1)' },
  riskBannerLow: { backgroundColor: 'rgba(0,200,81,0.08)' },
  riskLabel: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  riskSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },

  body: { padding: spacing.md },
  editButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  editButtonText: { color: colors.text.primary, fontSize: 14, fontWeight: '700' },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  infoLabel: { fontSize: 13, color: colors.text.secondary, flex: 1 },
  infoValue: { fontSize: 13, color: colors.text.primary, flex: 2, textAlign: 'right' },

  noConditions: { fontSize: 13, color: colors.text.muted, fontStyle: 'italic' },
  conditionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 2, marginBottom: 2 },
  conditionText: { fontSize: 13, color: colors.text.primary, flex: 1 },

  obsText: { fontSize: 13, color: colors.text.secondary, lineHeight: 20 },

  atendimentoCard: {
    backgroundColor: colors.background.surface,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  atendimentoHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  atendimentoDate: { fontSize: 12, color: colors.text.muted },
  atendimentoEx: { fontSize: 12, color: colors.brand.accent },
  atendimentoHakuna: { fontSize: 12, color: colors.text.secondary, marginBottom: spacing.xs },
  vitalsRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginTop: 4 },
  vital: { fontSize: 12, color: colors.text.secondary, backgroundColor: colors.background.elevated, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  atendimentoObs: { fontSize: 12, color: colors.text.secondary, marginTop: spacing.xs, fontStyle: 'italic' },

  fab: {
    position: 'absolute',
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  fabText: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
});
