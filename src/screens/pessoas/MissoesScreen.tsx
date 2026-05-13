import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useMissionEventAlerts } from '@/hooks/useMissionEventAlerts';
import { useOperationalContext } from '@/hooks/useOperationalContext';
import { useAuthStore } from '@/store/auth.store';
import { Alocacao, Missao, TeamOption, ShiftOption, meService, MissionNotification, MissionManagementState } from '@/services/me.service';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FloatingOperationalHeader, FLOATING_OPERATIONAL_HEADER_HEIGHT } from '@/components/ui/FloatingOperationalHeader';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function MissoesScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const [selectedEquipeId, setSelectedEquipeId] = useState<number | null>(null);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);
  const [observacoes, setObservacoes] = useState('');
  const [selectedManagerEquipeId, setSelectedManagerEquipeId] = useState<number | null>(null);
  const [selectedParticipantId, setSelectedParticipantId] = useState<number | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedManagerTurnoId, setSelectedManagerTurnoId] = useState<number | null>(null);
  const [managerTurnoDropdownOpen, setManagerTurnoDropdownOpen] = useState(false);
  const [managerMissionTitle, setManagerMissionTitle] = useState('');
  const [managerMissionDescription, setManagerMissionDescription] = useState('');
  const [managerMissionType, setManagerMissionType] = useState<'TODOS' | 'QUALQUER'>('TODOS');
  const [managerMessageTitle, setManagerMessageTitle] = useState('');
  const [managerMessageBody, setManagerMessageBody] = useState('');

  const {
    eventoAtivo,
    eventosDisponiveis,
    selectEventoAtivo,
    alocacoes,
    alocacoesQuery,
    missoes,
    missionJoin,
    missionJoinQuery,
    missionNotifications,
  } = useOperationalContext({
    withAllocations: true,
    withMissions: true,
    withMissionJoin: true,
    withNotifications: true,
  });
  const isLoading = alocacoesQuery.isLoading;
  const error = alocacoesQuery.error;
  const data = alocacoes;
  const missoesData = missoes;
  const request = missionJoin?.solicitacao ?? null;
  const managementQuery = useQuery<MissionManagementState>({
    queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id, selectedManagerEquipeId],
    queryFn: () => meService.gestaoMissoes(eventoAtivo?.id, selectedManagerEquipeId ?? undefined),
    enabled: !!eventoAtivo?.id,
    staleTime: 15_000,
  });
  const managementData = managementQuery.data;
  const missionEventAlerts = useMissionEventAlerts({
    events: eventosDisponiveis,
    selectedEventId: eventoAtivo?.id ?? null,
    enabled: eventosDisponiveis.length > 0,
  });
  const missionAlertLabelByEventId = Object.fromEntries(
    missionEventAlerts.alerts.map((alert) => [alert.eventId, alert.label]),
  );
  const markMissionAssignmentsViewed = useMutation({
    mutationFn: (eventId: number) => meService.marcarMissoesVisualizadas(eventId),
    onSuccess: (_, eventId) => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventId] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventId] });
    },
  });

  const requestMutation = useMutation({
    mutationFn: () => meService.solicitarIngressoMissao({
      evento_id: eventoAtivo!.id,
      equipe_id: selectedEquipeId ?? undefined,
      turno_id: selectedTurnoId ?? undefined,
      observacoes: observacoes.trim() || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'ingresso-missao', eventoAtivo?.id] });
      Alert.alert('Solicitação enviada', 'A coordenação vai analisar seu ingresso na missão e poderá alocar ou realocar conforme a necessidade.');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível enviar sua solicitação agora.';
      Alert.alert('Erro', msg);
    },
  });

  const markNotificationRead = useMutation({
    mutationFn: (id: number) => meService.marcarNotificacaoLida(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
  });
  const toggleMissionStatus = useMutation({
    mutationFn: (missaoId: number) => meService.toggleMissao(missaoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível atualizar o status da tarefa agora.';
      if (code === 'MISSAO_VENCIDA') {
        Alert.alert('Prazo expirado', msg);
      } else {
        Alert.alert('Erro', msg);
      }
    },
  });

  const assumirMissao = useMutation({
    mutationFn: (missaoId: number) => meService.assumirMissao(missaoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'mission-alerts', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível assumir a tarefa agora.';
      Alert.alert('Erro', msg);
    },
  });

  const managementAction = useMutation({
    mutationFn: (payload: Record<string, unknown>) => meService.acaoGestaoMissoes(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', 'gestao', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'missoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'alocacoes', eventoAtivo?.id] });
      queryClient.invalidateQueries({ queryKey: ['me', 'notificacoes', eventoAtivo?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Não foi possível concluir a ação de coordenação.';
      Alert.alert('Erro', msg);
    },
  });

  useEffect(() => {
    if (!eventoAtivo?.id || markMissionAssignmentsViewed.isPending) {
      return;
    }

    const hasUnreadAssignments = missoesData.some((missao) => !missao.visualizada);
    if (!hasUnreadAssignments) {
      return;
    }

    markMissionAssignmentsViewed.mutate(eventoAtivo.id);
  }, [eventoAtivo?.id, markMissionAssignmentsViewed, missoesData]);

  useEffect(() => {
    if (!managementData?.selected_equipe_id) {
      return;
    }

    setSelectedManagerEquipeId((current) => current ?? managementData.selected_equipe_id ?? null);
  }, [managementData?.selected_equipe_id]);

  useEffect(() => {
    if (!managementData || !selectedParticipantId) {
      return;
    }

    const selectedParticipant = managementData.participantes.find(
      (participant) => participant.usuario_id === selectedParticipantId,
    );

    if (!selectedParticipant) {
      setSelectedParticipantId(null);
      setParticipantSearch('');
    }
  }, [managementData, selectedParticipantId]);

  const deferredParticipantSearch = React.useDeferredValue(participantSearch.trim().toLowerCase());
  const selectedParticipant = managementData?.participantes.find(
    (participant) => participant.usuario_id === selectedParticipantId,
  ) ?? null;
  const selectedManagerTurno = managementData?.turnos.find(
    (turno) => turno.id === selectedManagerTurnoId,
  ) ?? null;
  const filteredParticipants = deferredParticipantSearch.length === 0
    ? []
    : managementData?.participantes
      .filter((participant) => {
        if (participant.usuario_id === selectedParticipantId) {
          return false;
        }

        const haystack = [
          participant.nome,
          participant.funcao,
          participant.equipe_nome,
          participant.turno_nome,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return haystack.includes(deferredParticipantSearch);
      })
      .slice(0, 8) ?? [];

  return (
    <View style={styles.flex}>
      <FloatingOperationalHeader
        eventoAtivo={eventoAtivo}
        eventosDisponiveis={eventosDisponiveis}
        onSelectEvento={selectEventoAtivo}
        missionAlertBadge={missionEventAlerts.badge}
        missionAlertLabelByEventId={missionAlertLabelByEventId}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + FLOATING_OPERATIONAL_HEADER_HEIGHT + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
        {missionEventAlerts.hasOtherEventAlert && (
          <Card style={styles.switchAlertCard}>
            <View style={styles.switchAlertHeader}>
              <MaterialCommunityIcons name="bell-alert-outline" size={18} color={colors.brand.primary} />
              <Text style={styles.switchAlertTitle}>Há missão pedindo atenção em outro evento</Text>
            </View>
            <Text style={styles.switchAlertText}>
              Toque no seletor de missão no topo para trocar de evento e ver sua nova alocação ou mensagens pendentes.
            </Text>
          </Card>
        )}

        {isLoading && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brand.primary} size="large" />
          </View>
        )}

        {error && (
          <View style={styles.center}>
            <Text style={styles.errorText}>Não foi possível carregar as missões.</Text>
          </View>
        )}

        {!isLoading && !error && !eventoAtivo && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="calendar-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>Sem missão ativa</Text>
            <Text style={styles.emptyText}>
              Você não está alocado em nenhuma missão no momento.
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && data && data.alocacoes.length === 0 && (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="flag-remove" size={48} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>Sem alocação</Text>
            <Text style={styles.emptyText}>
              Você está no evento, mas ainda não foi vinculado a uma equipe. O check-in registra sua presença, mas não cria alocação de missão.
            </Text>
            <Text style={styles.emptyHint}>
              Para aparecer em "Minhas Missões", é necessário cadastro/alocação em equipe pela coordenação ou um fluxo futuro de autoingresso.
            </Text>
          </View>
        )}

        {!isLoading && eventoAtivo && data && data.alocacoes.length === 0 && (
          <MissionJoinCard
            request={request}
            equipes={missionJoin?.equipes ?? []}
            turnos={missionJoin?.turnos ?? []}
            selectedEquipeId={selectedEquipeId}
            selectedTurnoId={selectedTurnoId}
            observacoes={observacoes}
            loading={missionJoinQuery.isLoading || requestMutation.isPending}
            onEquipeSelect={setSelectedEquipeId}
            onTurnoSelect={setSelectedTurnoId}
            onObservacoesChange={setObservacoes}
            onSubmit={() => {
              if (!eventoAtivo) return;
              requestMutation.mutate();
            }}
          />
        )}

        {!isLoading && data?.alocacoes.map((aloc: Alocacao, idx: number) => (
          <AlocacaoCard key={idx} alocacao={aloc} eventoNome={data.evento?.nome} />
        ))}

        {/* Equipe missions */}
        {missoesData && missoesData.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="clipboard-list-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>TAREFAS DA EQUIPE</Text>
            </View>
            {missoesData.map((m: Missao) => (
              <MissaoCard
                key={m.id}
                missao={m}
                currentUserId={currentUser?.id ?? 0}
                disabled={toggleMissionStatus.isPending || assumirMissao.isPending}
                onToggle={() => toggleMissionStatus.mutate(m.id)}
                onAssumirTarefa={() => assumirMissao.mutate(m.id)}
              />
            ))}
          </>
        )}

        {!!missionNotifications.length && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="bullhorn-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>MENSAGENS DA MISSÃO</Text>
            </View>
            {missionNotifications.map((notification) => (
              <MissionNotificationCard
                key={notification.id}
                notification={notification}
                onPress={() => {
                  if (!notification.lido_em) {
                    markNotificationRead.mutate(notification.id);
                  }
                }}
              />
            ))}
          </>
        )}

        {managementData?.can_manage && (
          <>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="shield-account-outline" size={16} color={colors.brand.primary} />
              <Text style={styles.sectionTitle}>GESTÃO DA EQUIPE</Text>
            </View>

            {!!managementData.equipes.length && (
              <Card style={styles.joinCard}>
                <Text style={styles.joinLabel}>Equipe em gestão</Text>
                <View style={styles.choiceList}>
                  {managementData.equipes.map((equipe) => (
                    <TouchableOpacity
                      key={equipe.id}
                      onPress={() => setSelectedManagerEquipeId(equipe.id)}
                      style={[
                        styles.choiceChip,
                        selectedManagerEquipeId === equipe.id && styles.choiceChipActive,
                      ]}
                    >
                      <Text style={[
                        styles.choiceChipText,
                        selectedManagerEquipeId === equipe.id && styles.choiceChipTextActive,
                      ]}
                      >
                        {equipe.nome}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Card>
            )}

            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>Atribuições</Text>
              <Input
                label="Servidor"
                value={participantSearch}
                onChangeText={(value) => {
                  setParticipantSearch(value);
                  if (selectedParticipantId) {
                    setSelectedParticipantId(null);
                  }
                }}
                placeholder="Busque por nome, função, equipe ou turno"
                autoCapitalize="words"
                autoCorrect={false}
              />
              {!!selectedParticipant && (
                <View style={styles.selectedParticipantCard}>
                  <View style={styles.selectedParticipantContent}>
                    <Text style={styles.managerRowTitle}>{selectedParticipant.nome}</Text>
                    <Text style={styles.managerRowMeta}>
                      {selectedParticipant.funcao || 'Sem função'}
                      {selectedParticipant.equipe_nome ? ` • ${selectedParticipant.equipe_nome}` : ''}
                      {selectedParticipant.turno_nome ? ` • ${selectedParticipant.turno_nome}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedParticipantId(null);
                      setParticipantSearch('');
                    }}
                    style={styles.selectedParticipantClear}
                  >
                    <MaterialCommunityIcons name="close-circle-outline" size={20} color={colors.text.muted} />
                  </TouchableOpacity>
                </View>
              )}
              {!!filteredParticipants.length && (
                <View style={styles.autocompleteList}>
                  {filteredParticipants.map((participant, index) => (
                    <TouchableOpacity
                      key={participant.usuario_id}
                      onPress={() => {
                        setSelectedParticipantId(participant.usuario_id);
                        setParticipantSearch('');
                      }}
                      style={[
                        styles.autocompleteOption,
                        index === 0 && styles.autocompleteOptionFirst,
                      ]}
                    >
                      <Text style={styles.autocompleteOptionTitle}>{participant.nome}</Text>
                      <Text style={styles.autocompleteOptionMeta}>
                        {participant.funcao || 'Sem função'}
                        {participant.equipe_nome ? ` • ${participant.equipe_nome}` : ''}
                        {participant.turno_nome ? ` • ${participant.turno_nome}` : ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {participantSearch.trim().length > 0 && !filteredParticipants.length && !selectedParticipant && (
                <Text style={styles.autocompleteEmpty}>Nenhum servidor encontrado.</Text>
              )}
              {!!managementData.turnos.length && (
                <>
                  <Text style={styles.joinLabel}>Turno</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    activeOpacity={0.8}
                    onPress={() => setManagerTurnoDropdownOpen((open) => !open)}
                  >
                    <Text style={[
                      styles.dropdownTriggerText,
                      !selectedManagerTurno && styles.dropdownTriggerPlaceholder,
                    ]}>
                      {selectedManagerTurno?.nome ?? 'Sem turno'}
                    </Text>
                    <MaterialCommunityIcons
                      name={managerTurnoDropdownOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.text.muted}
                    />
                  </TouchableOpacity>
                  {managerTurnoDropdownOpen && (
                    <View style={styles.autocompleteList}>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedManagerTurnoId(null);
                          setManagerTurnoDropdownOpen(false);
                        }}
                        style={[styles.autocompleteOption, styles.autocompleteOptionFirst]}
                      >
                        <Text style={styles.autocompleteOptionTitle}>Sem turno</Text>
                      </TouchableOpacity>
                      {managementData.turnos.map((turno) => (
                        <TouchableOpacity
                          key={turno.id}
                          onPress={() => {
                            setSelectedManagerTurnoId(turno.id);
                            setManagerTurnoDropdownOpen(false);
                          }}
                          style={styles.autocompleteOption}
                        >
                          <Text style={styles.autocompleteOptionTitle}>{turno.nome}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}
              <Button
                label="SALVAR ATRIBUIÇÃO"
                variant="secondary"
                onPress={() => {
                  if (!eventoAtivo?.id || !selectedManagerEquipeId || !selectedParticipantId) return;
                  managementAction.mutate({
                    action: 'save_alocacao',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    usuario_id: selectedParticipantId,
                    turno_id: selectedManagerTurnoId ?? undefined,
                  });
                }}
                disabled={!selectedManagerEquipeId || !selectedParticipantId || managementAction.isPending}
              />
              <Text style={styles.joinLabel}>Membros da equipe</Text>
              {!managementData.alocacoes.length && (
                <Text style={styles.autocompleteEmpty}>Nenhum membro alocado nesta equipe.</Text>
              )}
              {!!managementData.alocacoes.length && managementData.alocacoes.map((allocation) => (
                <View key={allocation.usuario_id} style={styles.managerRow}>
                  <View style={styles.managerRowContent}>
                    <Text style={styles.managerRowTitle}>{allocation.nome}</Text>
                    <Text style={styles.managerRowMeta}>{allocation.turno || 'Sem turno'}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                      Alert.alert(
                        'Remover membro',
                        `Deseja remover ${allocation.nome} desta equipe?`,
                        [
                          { text: 'Cancelar', style: 'cancel' },
                          {
                            text: 'Remover',
                            style: 'destructive',
                            onPress: () => {
                              managementAction.mutate({
                                action: 'remove_alocacao',
                                evento_id: eventoAtivo.id,
                                equipe_id: selectedManagerEquipeId,
                                usuario_id: allocation.usuario_id,
                              });
                            },
                          },
                        ],
                      );
                    }}
                  >
                    <MaterialCommunityIcons name="account-remove-outline" size={20} color={colors.status.critical} />
                  </TouchableOpacity>
                </View>
              ))}
            </Card>

            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>Nova missão</Text>
              <Input label="Título" value={managerMissionTitle} onChangeText={setManagerMissionTitle} />
              <Input label="Descrição" value={managerMissionDescription} onChangeText={setManagerMissionDescription} multiline numberOfLines={3} />
              <View style={styles.choiceList}>
                {(['TODOS', 'QUALQUER'] as const).map((type) => (
                  <TouchableOpacity
                    key={type}
                    onPress={() => setManagerMissionType(type)}
                    style={[styles.choiceChip, managerMissionType === type && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceChipText, managerMissionType === type && styles.choiceChipTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Button
                label="CRIAR MISSÃO"
                onPress={() => {
                  if (!eventoAtivo?.id || !selectedManagerEquipeId || !managerMissionTitle.trim()) return;
                  managementAction.mutate({
                    action: 'create_missao',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    titulo: managerMissionTitle.trim(),
                    descricao: managerMissionDescription.trim(),
                    tipo_conclusao: managerMissionType,
                  }, {
                    onSuccess: () => {
                      setManagerMissionTitle('');
                      setManagerMissionDescription('');
                    },
                  });
                }}
                disabled={!selectedManagerEquipeId || !managerMissionTitle.trim() || managementAction.isPending}
              />
              {managementData.missoes.map((missao) => (
                <View key={missao.id} style={styles.managerBlock}>
                  <Text style={styles.managerRowTitle}>{missao.titulo}</Text>
                  {!!missao.descricao && <Text style={styles.managerRowMeta}>{missao.descricao}</Text>}
                  <View style={styles.choiceList}>
                    <TouchableOpacity
                      onPress={() => {
                        if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                        managementAction.mutate({
                          action: missao.status === 'CONCLUIDA' ? 'reativar_missao' : 'concluir_missao',
                          evento_id: eventoAtivo.id,
                          equipe_id: selectedManagerEquipeId,
                          missao_id: missao.id,
                        });
                      }}
                      style={styles.miniAction}
                    >
                      <Text style={styles.miniActionText}>{missao.status === 'CONCLUIDA' ? 'Reativar' : 'Concluir'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                        managementAction.mutate({
                          action: 'delete_missao',
                          evento_id: eventoAtivo.id,
                          equipe_id: selectedManagerEquipeId,
                          missao_id: missao.id,
                        });
                      }}
                      style={styles.miniAction}
                    >
                      <Text style={styles.miniActionText}>Remover</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </Card>

            <Card style={styles.joinCard}>
              <Text style={styles.joinLabel}>Mensagem da equipe</Text>
              <Input label="Título" value={managerMessageTitle} onChangeText={setManagerMessageTitle} />
              <Input label="Mensagem" value={managerMessageBody} onChangeText={setManagerMessageBody} multiline numberOfLines={4} />
              <Button
                label="ENVIAR MENSAGEM"
                variant="secondary"
                onPress={() => {
                  if (!eventoAtivo?.id || !selectedManagerEquipeId || !managerMessageTitle.trim() || !managerMessageBody.trim()) return;
                  managementAction.mutate({
                    action: 'send_mensagem',
                    evento_id: eventoAtivo.id,
                    equipe_id: selectedManagerEquipeId,
                    titulo: managerMessageTitle.trim(),
                    mensagem: managerMessageBody.trim(),
                  }, {
                    onSuccess: () => {
                      setManagerMessageTitle('');
                      setManagerMessageBody('');
                    },
                  });
                }}
                disabled={!selectedManagerEquipeId || !managerMessageTitle.trim() || !managerMessageBody.trim() || managementAction.isPending}
              />
              {managementData.mensagens.map((mensagem) => (
                <View key={mensagem.id} style={styles.managerBlock}>
                  <Text style={styles.managerRowTitle}>{mensagem.titulo}</Text>
                  <Text style={styles.managerRowMeta}>{mensagem.mensagem}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (!eventoAtivo?.id || !selectedManagerEquipeId) return;
                      managementAction.mutate({
                        action: 'delete_mensagem',
                        evento_id: eventoAtivo.id,
                        equipe_id: selectedManagerEquipeId,
                        mensagem_id: mensagem.id,
                      });
                    }}
                    style={styles.miniAction}
                  >
                    <Text style={styles.miniActionText}>Excluir</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function MissionNotificationCard({
  notification,
  onPress,
}: {
  notification: MissionNotification;
  onPress: () => void;
}) {
  const isUnread = !notification.lido_em;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <Card style={[
        styles.notificationCard,
        isUnread ? styles.notificationCardUnread : styles.notificationCardRead,
      ] as any}>
        <View style={styles.notifTopRow}>
          <Text style={[styles.notifTitle, !isUnread && styles.notifTitleRead]}>
            {notification.titulo}
          </Text>
          <View style={[
            styles.statusBadge,
            isUnread ? styles.notificationUnread : styles.notificationRead,
          ]}>
            <Text style={styles.statusText}>{isUnread ? 'NOVA' : 'LIDA'}</Text>
          </View>
        </View>
        {!!notification.equipe_nome && (
          <Text style={styles.notifMeta}>Equipe: {notification.equipe_nome}</Text>
        )}
        <Text style={[styles.notifBody, !isUnread && styles.notifBodyRead]}>
          {notification.mensagem}
        </Text>
      </Card>
    </TouchableOpacity>
  );
}

function MissaoCard({
  missao,
  currentUserId,
  onToggle,
  onAssumirTarefa,
  disabled,
}: {
  missao: Missao;
  currentUserId: number;
  onToggle: () => void;
  onAssumirTarefa: () => void;
  disabled?: boolean;
}) {
  const [membrosExpanded, setMembrosExpanded] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  const isQualquer = missao.tipo_conclusao === 'QUALQUER';
  const missaoEncerrada = missao.status === 'CONCLUIDA';
  const emExecucao = missao.status === 'EM_EXECUCAO';
  const euSouExecutor = isQualquer && missao.executor_usuario_id === currentUserId;
  const concluida = missao.status_usuario === 'CONCLUIDA';
  const encerrada = missaoEncerrada && !concluida;
  const emAndamento = missao.status_usuario === 'EM_ANDAMENTO';
  const vencida = missao.vencida;

  React.useEffect(() => {
    if (concluida || encerrada) setExpanded(false);
  }, [concluida, encerrada]);

  const isCollapsed = (concluida || encerrada) && !expanded;

  // For QUALQUER: can the current user toggle? Only if they are executor.
  // For TODOS: always toggleable unless mission is closed or overdue.
  const podeToggle = !missaoEncerrada && !vencida && (isQualquer ? euSouExecutor && (emAndamento || concluida) : true);

  const handleToggle = () => {
    if (!concluida) {
      Alert.alert(
        'Confirmar conclusão',
        'Tem certeza que deseja marcar esta missão como concluída? Esta ação não poderá ser desfeita.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Concluir', style: 'destructive', onPress: onToggle },
        ],
      );
    } else {
      onToggle();
    }
  };

  // Show "Assumir" when QUALQUER + ATIVA + user hasn't assumed yet
  const podeAssumir = isQualquer && missao.status === 'ATIVA';

  // Urgency background based on time remaining (only for active, assigned missions)
  const urgency = React.useMemo(() => {
    if (!missao.prazo_at || concluida || vencida) return null;
    if (isQualquer && !euSouExecutor) return null;
    const msLeft = new Date(missao.prazo_at).getTime() - Date.now();
    if (msLeft <= 0) return null;
    if (msLeft <= 30 * 60 * 1000) return 'critical';
    if (msLeft <= 2 * 60 * 60 * 1000) return 'warning';
    return null;
  }, [missao.prazo_at, concluida, vencida, isQualquer, euSouExecutor]);

  // Accent color
  const accentStyle = vencida
    ? styles.missaoAccentVencida
    : concluida
      ? styles.missaoAccentDone
      : emExecucao
        ? styles.missaoAccentExec
        : styles.missaoAccent;

  // Badge label
  let badgeLabel = 'PENDENTE';
  let badgeStyle = styles.statusAtiva;
  if (vencida && !concluida) { badgeLabel = 'VENCIDA'; badgeStyle = styles.statusVencida; }
  else if (concluida) { badgeLabel = 'FEITA'; badgeStyle = styles.statusDone; }
  else if (missaoEncerrada) { badgeLabel = 'ENCERRADA'; badgeStyle = styles.statusEncerrada; }
  else if (emAndamento) { badgeLabel = 'EM ANDAMENTO'; badgeStyle = styles.statusExec; }
  else if (emExecucao && !euSouExecutor) { badgeLabel = 'EM EXECUÇÃO'; badgeStyle = styles.statusExec; }

  // Helper text
  let helperText = '';
  if (vencida && !concluida) {
    helperText = 'Prazo expirado. Conclua via administração se necessário.';
  } else if (missaoEncerrada && !concluida) {
    helperText = 'Missão encerrada pela coordenação.';
  } else if (isQualquer) {
    if (missao.status === 'ATIVA') {
      helperText = 'Nenhum membro assumiu ainda.';
    } else if (emExecucao && !euSouExecutor) {
      const executor = missao.membros.find((m) => m.usuario_id === missao.executor_usuario_id);
      helperText = executor ? `Em execução por ${executor.nome}.` : 'Em execução por outro membro.';
    } else if (euSouExecutor && emAndamento) {
      helperText = 'Toque para marcar como feita.';
    } else if (euSouExecutor && concluida) {
      helperText = missaoEncerrada ? '' : 'Toque para desfazer a conclusão.';
    }
  } else {
    helperText = missaoEncerrada ? '' : `Toque para marcar como ${concluida ? 'pendente' : 'feita'}.`;
  }

  // Members for collapse
  const showMembros = missao.membros.length > 0;
  const membrosConcluidos = missao.membros.filter((m) => m.status_membro === 'CONCLUIDA');
  const membrosPendentes = missao.membros.filter((m) => m.status_membro !== 'CONCLUIDA');
  const collapseLabel = isQualquer
    ? `${membrosConcluidos.length} concluíram`
    : `${membrosConcluidos.length}/${missao.membros.length} concluídos`;

  return (
    <Card style={[
      styles.missaoCard,
      disabled && styles.cardDisabled,
      (concluida || encerrada) && styles.cardConcluida,
      urgency === 'warning' && styles.cardUrgencyWarning,
      urgency === 'critical' && styles.cardUrgencyCritical,
    ].filter(Boolean) as any}>
      <View style={accentStyle} />
      <View style={styles.alocContent}>
        {/* Title row: expands when collapsed; collapses when expanded+concluida; toggles status otherwise */}
        <TouchableOpacity
          activeOpacity={isCollapsed || concluida || encerrada ? 0.7 : (podeToggle ? 0.8 : 1)}
          onPress={
            isCollapsed
              ? () => setExpanded(true)
              : (concluida || encerrada)
                ? () => setExpanded(false)
                : podeToggle ? handleToggle : undefined
          }
          disabled={!isCollapsed && !concluida && !encerrada && (disabled || !podeToggle)}
        >
          <View style={styles.missaoRow}>
            <MaterialCommunityIcons
              name={concluida || encerrada ? 'check-circle' : emAndamento ? 'progress-check' : 'circle-outline'}
              size={18}
              color={concluida ? colors.status.active : encerrada ? colors.brand.primary : emAndamento ? colors.brand.accent : colors.brand.primary}
            />
            <Text style={[styles.missaoTitulo, (concluida || encerrada) && styles.missaoTituloDone]}>
              {missao.titulo}
            </Text>
          </View>
        </TouchableOpacity>

        {!isCollapsed && (
          <>
            {!!missao.descricao && (
              <Text style={[styles.missaoDesc, (concluida || encerrada) && styles.missaoDescDone]}>{missao.descricao}</Text>
            )}

            {/* Meta row */}
            <View style={styles.alocRow}>
              <MaterialCommunityIcons name="account-group" size={14} color={colors.text.muted} />
              <Text style={[styles.missaoMeta, (concluida || encerrada) && styles.missaoMetaDone]}>{missao.equipe_nome}</Text>
              <View style={[styles.statusBadge, badgeStyle]}>
                <Text style={styles.statusText}>{badgeLabel}</Text>
              </View>
              {isQualquer && (
                <View style={styles.tipoBadge}>
                  <Text style={styles.tipoText}>QUALQUER</Text>
                </View>
              )}
            </View>

            {!!missao.prazo_at && (
              <View style={styles.prazoRow}>
                <MaterialCommunityIcons
                  name="clock-alert-outline"
                  size={12}
                  color={vencida ? colors.status.critical : colors.text.muted}
                />
                <Text style={[styles.prazoText, vencida && styles.prazoTextVencida]}>
                  Prazo: {new Date(missao.prazo_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            )}

            {!!helperText && (
              <Text style={[styles.missaoHelperText, (concluida || encerrada) && styles.missaoHelperTextDone]}>
                {helperText}
              </Text>
            )}

            {/* Assumir button (QUALQUER + ATIVA) */}
            {podeAssumir && (
              <TouchableOpacity
                style={[styles.assumirBtn, disabled && styles.cardDisabled]}
                activeOpacity={0.8}
                disabled={disabled}
                onPress={onAssumirTarefa}
              >
                <MaterialCommunityIcons name="hand-pointing-right" size={15} color="#fff" />
                <Text style={styles.assumirBtnText}>ASSUMIR TAREFA</Text>
              </TouchableOpacity>
            )}

            {/* Members collapse */}
            {showMembros && (
              <>
                <TouchableOpacity
                  style={styles.collapseRow}
                  activeOpacity={0.7}
                  onPress={() => setMembrosExpanded((v) => !v)}
                >
                  <MaterialCommunityIcons
                    name={membrosExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.text.muted}
                  />
                  <Text style={styles.collapseLabel}>{collapseLabel}</Text>
                </TouchableOpacity>

                {membrosExpanded && (
                  <View style={styles.membrosList}>
                    {membrosConcluidos.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons name="check-circle" size={13} color={colors.status.active} />
                        <Text style={[styles.membroNome, (concluida || encerrada) && styles.membroNomeDone]}>{m.nome}</Text>
                      </View>
                    ))}
                    {!isQualquer && membrosPendentes.map((m) => (
                      <View key={m.usuario_id} style={styles.membroRow}>
                        <MaterialCommunityIcons
                          name={m.status_membro === 'EM_ANDAMENTO' ? 'progress-check' : 'circle-outline'}
                          size={13}
                          color={m.status_membro === 'EM_ANDAMENTO' ? colors.brand.accent : colors.text.muted}
                        />
                        <Text style={[styles.membroNome, styles.membroNomePendente]}>{m.nome}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        )}
      </View>
    </Card>
  );
}

function AlocacaoCard({
  alocacao,
  eventoNome,
}: {
  alocacao: Alocacao;
  eventoNome?: string;
}) {
  return (
    <Card style={styles.alocCard}>
      <View style={styles.alocContent}>
        {/* Event */}
        {eventoNome && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="flag-variant" size={16} color={colors.brand.primary} />
            <Text style={styles.alocLabel}>MISSÃO</Text>
            <Text style={styles.alocValue}>{eventoNome}</Text>
          </View>
        )}

        {/* Team */}
        {!!alocacao.equipe && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="account-group" size={16} color={colors.text.muted} />
            <Text style={styles.alocLabel}>EQUIPE</Text>
            <Text style={styles.alocValue}>{alocacao.equipe}</Text>
          </View>
        )}

        {/* Shift */}
        {!!alocacao.turno && (
          <View style={styles.alocRow}>
            <MaterialCommunityIcons name="clock-outline" size={16} color={colors.text.muted} />
            <Text style={styles.alocLabel}>TURNO</Text>
            <Text style={styles.alocValue}>{alocacao.turno}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}

function MissionJoinCard({
  request,
  equipes,
  turnos,
  selectedEquipeId,
  selectedTurnoId,
  observacoes,
  loading,
  onEquipeSelect,
  onTurnoSelect,
  onObservacoesChange,
  onSubmit,
}: {
  request: { status: string; equipe_nome: string; turno_nome: string; observacoes: string } | null;
  equipes: TeamOption[];
  turnos: ShiftOption[];
  selectedEquipeId: number | null;
  selectedTurnoId: number | null;
  observacoes: string;
  loading: boolean;
  onEquipeSelect: (id: number | null) => void;
  onTurnoSelect: (id: number | null) => void;
  onObservacoesChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const hasPendingRequest = request?.status === 'PENDENTE';

  return (
    <Card style={styles.joinCard}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="account-plus-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.sectionTitle}>INGRESSO NA MISSÃO</Text>
      </View>

      {request && (
        <View style={styles.requestStatusBox}>
          <Text style={styles.requestStatusTitle}>Status atual: {request.status}</Text>
          {!!request.equipe_nome && (
            <Text style={styles.requestStatusText}>Equipe solicitada: {request.equipe_nome}</Text>
          )}
          {!!request.turno_nome && (
            <Text style={styles.requestStatusText}>Turno desejado: {request.turno_nome}</Text>
          )}
          {!!request.observacoes && (
            <Text style={styles.requestStatusText}>Observações: {request.observacoes}</Text>
          )}
        </View>
      )}

      <Text style={styles.joinLabel}>Equipe desejada</Text>
      <View style={styles.choiceList}>
        {equipes.map((equipe) => (
          <TouchableOpacity
            key={equipe.id}
            onPress={() => onEquipeSelect(selectedEquipeId === equipe.id ? null : equipe.id)}
            style={[
              styles.choiceChip,
              selectedEquipeId === equipe.id && styles.choiceChipActive,
            ]}
            activeOpacity={0.8}
          >
            <Text style={[
              styles.choiceChipText,
              selectedEquipeId === equipe.id && styles.choiceChipTextActive,
            ]}>
              {equipe.nome}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {!!turnos.length && (
        <>
          <Text style={styles.joinLabel}>Turno desejado</Text>
          <View style={styles.choiceList}>
            {turnos.map((turno) => (
              <TouchableOpacity
                key={turno.id}
                onPress={() => onTurnoSelect(selectedTurnoId === turno.id ? null : turno.id)}
                style={[
                  styles.choiceChip,
                  selectedTurnoId === turno.id && styles.choiceChipActive,
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.choiceChipText,
                  selectedTurnoId === turno.id && styles.choiceChipTextActive,
                ]}>
                  {turno.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Input
        label="Observações"
        placeholder="Ex.: posso apoiar à noite, tenho veículo, experiência em apoio..."
        value={observacoes}
        onChangeText={onObservacoesChange}
        multiline
        numberOfLines={3}
        containerStyle={styles.noteInput}
      />

      <Button
        label={hasPendingRequest ? 'ATUALIZAR SOLICITAÇÃO' : 'SOLICITAR INGRESSO'}
        onPress={onSubmit}
        loading={loading}
        fullWidth
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: colors.background.primary },
  content: { padding: spacing.lg, gap: spacing.md },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xxl },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  emptyText: {
    fontSize: 14, color: colors.text.secondary, textAlign: 'center', lineHeight: 20,
    paddingHorizontal: spacing.lg,
  },
  emptyHint: {
    fontSize: 12, color: colors.text.muted, textAlign: 'center', lineHeight: 18,
    paddingHorizontal: spacing.xl,
  },
  joinCard: { gap: spacing.md },
  requestStatusBox: {
    backgroundColor: 'rgba(245,166,35,0.10)',
    borderWidth: 1,
    borderColor: colors.status.standby,
    borderRadius: 10,
    padding: spacing.md,
    gap: spacing.xs,
  },
  requestStatusTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  requestStatusText: { fontSize: 12, color: colors.text.secondary, lineHeight: 17 },
  joinLabel: { fontSize: 12, fontWeight: '700', color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 1 },
  choiceList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choiceChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  choiceChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.16)',
  },
  choiceChipText: { color: colors.text.secondary, fontSize: 13, fontWeight: '600' },
  choiceChipTextActive: { color: colors.text.primary },
  noteInput: { marginTop: spacing.xs },
  errorText: { fontSize: 14, color: colors.status.critical },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: colors.text.muted, letterSpacing: 1.2,
  },
  switchAlertCard: {
    gap: spacing.xs,
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.10)',
  },
  switchAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  switchAlertTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  switchAlertText: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  managerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  managerRowContent: { flex: 1, gap: 2 },
  managerRowTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  managerRowMeta: { fontSize: 12, color: colors.text.secondary, lineHeight: 17 },
  selectedParticipantCard: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.surface,
  },
  selectedParticipantContent: { flex: 1, gap: 2 },
  selectedParticipantClear: { padding: spacing.xs },
  dropdownTrigger: {
    marginTop: spacing.xs,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
  },
  dropdownTriggerPlaceholder: {
    color: colors.text.muted,
  },
  autocompleteList: {
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.background.surface,
  },
  autocompleteOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  autocompleteOptionFirst: {
    borderTopWidth: 0,
  },
  autocompleteOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  autocompleteOptionMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.text.muted,
  },
  autocompleteEmpty: {
    marginTop: spacing.xs,
    fontSize: 12,
    color: colors.text.muted,
  },
  managerBlock: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  miniAction: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    backgroundColor: colors.background.surface,
  },
  miniActionText: { fontSize: 12, fontWeight: '700', color: colors.text.secondary },

  missaoCard: { padding: 0, overflow: 'hidden' },
  cardDisabled: { opacity: 0.7 },
  cardConcluida: { backgroundColor: colors.background.primary, borderColor: 'rgba(45,55,72,0.4)' },
  cardUrgencyWarning: { backgroundColor: 'rgba(245, 166, 35, 0.12)' },
  cardUrgencyCritical: { backgroundColor: 'rgba(255, 68, 68, 0.12)' },
  missaoAccent: { height: 3, backgroundColor: colors.brand.primary },
  missaoAccentDone: { height: 3, backgroundColor: colors.status.active },
  missaoAccentExec: { height: 3, backgroundColor: colors.brand.accent },
  missaoAccentVencida: { height: 3, backgroundColor: colors.status.critical },
  missaoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  missaoTitulo: { fontSize: 14, fontWeight: '600', color: colors.text.primary, flex: 1 },
  missaoTituloDone: { color: colors.text.muted, textDecorationLine: 'line-through' },
  missaoDesc: { fontSize: 13, color: colors.text.secondary, lineHeight: 18, marginLeft: 26 },
  missaoDescDone: { color: colors.text.muted },
  missaoMeta: { fontSize: 12, color: colors.text.muted, flex: 1 },
  missaoMetaDone: { opacity: 0.75 },
  missaoHelperText: { fontSize: 11, color: colors.text.muted, marginLeft: 26 },
  missaoHelperTextDone: { opacity: 0.7 },

  tipoBadge: {
    backgroundColor: 'rgba(245,166,35,0.15)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tipoText: { fontSize: 9, fontWeight: '700', color: colors.brand.accent, letterSpacing: 0.6 },

  assumirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brand.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    marginLeft: 26,
  },
  assumirBtnText: { color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 1 },

  collapseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginLeft: 26,
  },
  collapseLabel: { fontSize: 11, color: colors.text.muted },

  membrosList: { marginLeft: 26, marginTop: spacing.xs, gap: spacing.xs },
  membroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  membroNome: { fontSize: 12, color: colors.text.secondary },
  membroNomeDone: { color: colors.text.muted },
  membroNomePendente: { color: colors.text.muted },
  statusBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  statusAtiva:   { backgroundColor: 'rgba(200,16,46,0.15)' },
  statusDone:    { backgroundColor: 'rgba(0,200,81,0.12)' },
  statusExec:    { backgroundColor: 'rgba(245,166,35,0.18)' },
  statusEncerrada: { backgroundColor: 'rgba(255,255,255,0.08)' },
  statusVencida: { backgroundColor: 'rgba(200,16,46,0.25)' },
  statusText:    { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: colors.text.primary },
  prazoRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 26, marginTop: 2 },
  prazoText: { fontSize: 11, color: colors.text.muted },
  prazoTextVencida: { color: colors.status.critical, fontWeight: '600' },
  notificationCard: { gap: spacing.xs },
  notificationCardUnread: { borderColor: colors.brand.primary },
  notificationCardRead: { backgroundColor: colors.background.primary, borderColor: 'rgba(45,55,72,0.4)' },
  notificationUnread: { backgroundColor: 'rgba(200,16,46,0.15)' },
  notificationRead: { backgroundColor: colors.background.surface },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  notifTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
  },
  notifTitleRead: { color: colors.text.muted, fontWeight: '600' },
  notifMeta: {
    fontSize: 12,
    color: colors.text.muted,
  },
  notifBody: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  notifBodyRead: { color: colors.text.muted },

  alocCard: { padding: 0, overflow: 'hidden' },
  alocContent: { padding: spacing.md, gap: spacing.sm },
  alocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  alocLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    width: 56,
  },
  alocValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
  },
});
