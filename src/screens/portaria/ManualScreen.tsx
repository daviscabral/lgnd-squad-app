import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useEventoStore } from '@/store/evento.store';
import { checkinService, PortariaLookupResponse } from '@/services/checkin.service';
import { eventoService } from '@/services/evento.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

const schema = z.object({
  termo: z.string().min(3, 'Informe CPF ou número legendário'),
});
type FormData = z.infer<typeof schema>;

export function ManualScreen() {
  const { eventoAtivo, setEventoAtivo } = useEventoStore();
  const [voluntario, setVoluntario] = useState<PortariaLookupResponse['voluntario'] | null>(null);
  const [lastCheckin, setLastCheckin] = useState<'IN' | 'OUT' | null>(null);

  const { data: eventoAtivoData } = useQuery({
    queryKey: ['evento', 'ativo'],
    queryFn: eventoService.ativo,
    enabled: !eventoAtivo,
  });
  useEffect(() => {
    if (eventoAtivoData) setEventoAtivo(eventoAtivoData);
  }, [eventoAtivoData]);

  const {
    control,
    handleSubmit,
    reset: resetForm,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const lookupMutation = useMutation({
    mutationFn: ({ termo }: FormData) => checkinService.lookupManual(termo),
    onSuccess: (data) => {
      setVoluntario(data.voluntario);
      setLastCheckin(null);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Voluntário não encontrado.';
      Alert.alert('Não encontrado', msg);
      setVoluntario(null);
    },
  });

  const checkinMutation = useMutation({
    mutationFn: (tipo: 'IN' | 'OUT') => {
      if (!voluntario || !eventoAtivo) throw new Error('missing data');
      return checkinService.portariaCheckin({
        usuario_id: voluntario.id,
        evento_id: eventoAtivo.id,
        tipo,
      });
    },
    onSuccess: (_, tipo) => {
      setLastCheckin(tipo);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível registrar.';
      Alert.alert('Erro', msg);
    },
  });

  const clearResult = () => {
    setVoluntario(null);
    setLastCheckin(null);
    resetForm();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScreenHeader title="Busca Manual" subtitle={eventoAtivo?.nome ?? 'Sem missão ativa'} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Search form */}
        <Controller
          control={control}
          name="termo"
          render={({ field: { onChange, value, onBlur } }) => (
            <Input
              label="CPF ou Número Legendário"
              icon="account-search"
              placeholder="Ex: 00000000001 ou LGND-001"
              keyboardType="default"
              value={value ?? ''}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.termo?.message}
              autoCapitalize="characters"
            />
          )}
        />

        <Button
          label="BUSCAR"
          onPress={handleSubmit((data) => lookupMutation.mutate(data))}
          loading={isSubmitting || lookupMutation.isPending}
          fullWidth
          size="lg"
        />

        {/* Result */}
        {voluntario && (
          <Card style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <MaterialCommunityIcons name="account-check" size={22} color={colors.status.active} />
              <Text style={styles.resultTitle}>Voluntário encontrado</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.volNome}>{voluntario.nome}</Text>
            {!!voluntario.numero_legendario && (
              <Text style={styles.volLegend}>Nº {voluntario.numero_legendario}</Text>
            )}
            {!!voluntario.profissao && (
              <Text style={styles.volProfissao}>{voluntario.profissao}</Text>
            )}

            {/* Checkin feedback */}
            {lastCheckin && (
              <View style={[
                styles.feedbackBox,
                { backgroundColor: lastCheckin === 'IN' ? 'rgba(0,200,81,0.1)' : 'rgba(245,166,35,0.1)' },
              ]}>
                <MaterialCommunityIcons
                  name={lastCheckin === 'IN' ? 'login' : 'logout'}
                  size={18}
                  color={lastCheckin === 'IN' ? colors.status.active : colors.brand.accent}
                />
                <Text style={[
                  styles.feedbackText,
                  { color: lastCheckin === 'IN' ? colors.status.active : colors.brand.accent },
                ]}>
                  {lastCheckin === 'IN' ? 'Entrada registrada' : 'Saída registrada'}
                </Text>
              </View>
            )}

            {/* Action buttons */}
            {!lastCheckin && eventoAtivo && (
              <View style={styles.actionRow}>
                <Button
                  label="ENTRADA"
                  variant="primary"
                  size="md"
                  style={styles.actionBtn}
                  loading={checkinMutation.isPending && checkinMutation.variables === 'IN'}
                  disabled={checkinMutation.isPending}
                  onPress={() => checkinMutation.mutate('IN')}
                />
                <Button
                  label="SAÍDA"
                  variant="danger"
                  size="md"
                  style={styles.actionBtn}
                  loading={checkinMutation.isPending && checkinMutation.variables === 'OUT'}
                  disabled={checkinMutation.isPending}
                  onPress={() => checkinMutation.mutate('OUT')}
                />
              </View>
            )}

            <Button
              label={lastCheckin ? 'NOVA BUSCA' : 'CANCELAR'}
              variant="ghost"
              onPress={clearResult}
              fullWidth
            />
          </Card>
        )}

        {!eventoAtivo && (
          <View style={styles.noEvento}>
            <MaterialCommunityIcons name="alert-circle-outline" size={32} color={colors.brand.accent} />
            <Text style={styles.noEventoText}>
              Nenhuma missão ativa. O checkin não pode ser registrado.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.md },

  resultCard: { gap: spacing.sm },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTitle: { fontSize: 15, fontWeight: '700', color: colors.status.active },
  divider: { height: 1, backgroundColor: colors.border },

  volNome:     { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  volLegend:   { fontSize: 13, fontWeight: '600', color: colors.brand.primary },
  volProfissao: { fontSize: 13, color: colors.text.secondary },

  feedbackBox: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    padding: spacing.sm, borderRadius: 8, marginTop: spacing.xs,
  },
  feedbackText: { fontSize: 14, fontWeight: '700' },

  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  actionBtn:  { flex: 1 },

  noEvento: {
    alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg,
  },
  noEventoText: {
    fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20,
  },
});
