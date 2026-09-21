import React, { useEffect, useMemo, useState } from 'react';
import * as Sentry from '@sentry/react-native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';

import { API_URL } from '@/config/api';
import { useAuthStore } from '@/store/auth.store';
import { useParticipantProfile } from '@/hooks/useParticipantProfile';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { api } from '@/services/api';
import { meService } from '@/services/me.service';
import { changeLocale } from '@/i18n';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { Input } from '@/components/ui/Input';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { DOCUMENT_TYPE_OPTIONS } from '@/utils/documentTypes';
import { maskCpf } from '@/utils/maskCpf';
import { composePhone, formatPhoneNumber, parsePhone, PHONE_COUNTRIES, PhoneCountryCode } from '@/utils/phone';
import { requiresCpfForProfile } from '@/utils/profileRequirements';
import { useNetworkStore } from '@/store/network.store';

const ROLE_KEYS: Record<string, string> = {
  admin: 'role.admin',
  admin_coordenador: 'role.admin_coordenador',
  admin_fire: 'role.admin_fire',
  gestor_pedidos: 'role.gestor_pedidos',
  hakuna: 'role.hakuna',
  hakuna_atestado: 'role.hakuna_atestado',
  hakuna_certificado: 'role.hakuna_certificado',
  portaria: 'role.portaria',
  fire: 'role.fire',
  civil: 'role.civil',
  legendario: 'role.legendario',
};

const ROLE_PRIORITY = ['admin', 'admin_coordenador', 'gestor_pedidos', 'admin_fire', 'hakuna', 'hakuna_atestado', 'hakuna_certificado', 'portaria', 'fire', 'legendario', 'civil'] as const;

type EditableProfile = {
  nome: string;
  email: string;
  telefone: string;
  telefone_country: PhoneCountryCode;
  telefone_dial_code: string;
  data_nascimento: string;
  cpf: string;
  documento_tipo: string;
  documento_numero: string;
  numero_legendario: string;
  numero_squad: string;
  profissao: string;
  end_cep: string;
  end_rua: string;
  end_numero: string;
  end_complemento: string;
  end_bairro: string;
  end_cidade: string;
  end_estado: string;
  end_pais: string;
  alergias: string;
  problemas_saude: string;
  peso: string;
  altura: string;
  comorbidades: boolean;
  comorbidades_detalhe: string;
  cirurgias: boolean;
  cirurgias_detalhe: string;
  medicacao_continua: boolean;
  medicacao_continua_detalhe: string;
  contato_emerg_nome: string;
  contato_emerg_tel: string;
  contato_emerg_tel_country: PhoneCountryCode;
  contato_emerg_tel_dial_code: string;
  contato_emerg_parentesco: string;
  idioma: string;
};

function resolveDisplayRoleKey(roles: string[] | undefined, fallback: string): string {
  const allRoles = roles?.length ? roles : [fallback];

  for (const currentRole of ROLE_PRIORITY) {
    if (allRoles.includes(currentRole)) {
      return ROLE_KEYS[currentRole] ?? currentRole;
    }
  }

  return ROLE_KEYS[fallback] ?? fallback;
}

function initials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return (parts[0] ?? 'LG').slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildFormState(participant: NonNullable<ReturnType<typeof useParticipantProfile>['participant']>): EditableProfile {
  const telefone = parsePhone(participant.telefone ?? '');
  const emergencia = parsePhone(participant.contato_emerg_tel ?? '');
  return {
    nome: participant.nome ?? '',
    email: participant.email ?? '',
    telefone: formatPhoneNumber(telefone.number, telefone.country),
    telefone_country: telefone.country,
    telefone_dial_code: telefone.dialCode,
    data_nascimento: participant.data_nascimento ?? '',
    cpf: participant.cpf ?? '',
    documento_tipo: participant.documento_tipo ?? '',
    documento_numero: participant.documento_numero ?? '',
    numero_legendario: String(participant.numero_legendario ?? '').replace(/\D+/g, ''),
    numero_squad: String(participant.numero_squad ?? '').replace(/\D+/g, ''),
    profissao: participant.profissao ?? '',
    end_cep: participant.end_cep ?? '',
    end_rua: participant.end_rua ?? '',
    end_numero: participant.end_numero ?? '',
    end_complemento: participant.end_complemento ?? '',
    end_bairro: participant.end_bairro ?? '',
    end_cidade: participant.end_cidade ?? '',
    end_estado: participant.end_estado ?? '',
    end_pais: participant.end_pais ?? 'Brasil',
    alergias: participant.alergias ?? '',
    problemas_saude: participant.problemas_saude ?? '',
    peso: participant.peso ?? '',
    altura: participant.altura ?? '',
    comorbidades: Boolean(participant.comorbidades),
    comorbidades_detalhe: participant.comorbidades_detalhe ?? '',
    cirurgias: Boolean(participant.cirurgias),
    cirurgias_detalhe: participant.cirurgias_detalhe ?? '',
    medicacao_continua: Boolean(participant.medicacao_continua),
    medicacao_continua_detalhe: participant.medicacao_continua_detalhe ?? '',
    contato_emerg_nome: participant.contato_emerg_nome ?? '',
    contato_emerg_tel: formatPhoneNumber(emergencia.number, emergencia.country),
    contato_emerg_tel_country: emergencia.country,
    contato_emerg_tel_dial_code: emergencia.dialCode,
    contato_emerg_parentesco: participant.contato_emerg_parentesco ?? '',
    idioma: participant.idioma ?? '',
  };
}

function documentLabelKey(tipo: string): string {
  if (tipo === 'atestado_medico') return 'profile.doc_medical';
  if (tipo === 'certificado_curso_teorico_fire') return 'profile.doc_fire_cert';
  return tipo;
}

function documentStatus(
  documento: { validade_ate: string | null; requer_envio: boolean; expirado: boolean; status: string },
  t: (k: string, opts?: Record<string, unknown>) => string,
): string {
  if (documento.requer_envio) {
    return documento.expirado ? t('profile.doc_expired') : t('profile.doc_pending_validation');
  }
  if (documento.validade_ate) {
    return t('profile.doc_valid_until', { date: documento.validade_ate });
  }
  if (documento.status === 'valido') {
    return t('profile.doc_valid_this_event');
  }
  return t('profile.doc_pending_validation');
}

export function PerfilScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);
  const setUser = useAuthStore((state) => state.setUser);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const { participant, refreshProfile } = useParticipantProfile();
  const [loggingOut, setLoggingOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [form, setForm] = useState<EditableProfile | null>(null);
  const [senha, setSenha] = useState('');
  const [senhaConfirmacao, setSenhaConfirmacao] = useState('');
  const [aceiteTermo, setAceiteTermo] = useState(false);
  const [aceiteLgpd, setAceiteLgpd] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: refreshProfile,
  });

  useEffect(() => {
    if (!participant) return;
    setForm(buildFormState(participant));
  }, [participant]);

  const isForeign = useMemo(() => {
    const pais = (form?.end_pais ?? '').trim().toLowerCase();
    return pais !== '' && !['brasil', 'br', 'brazil'].includes(pais);
  }, [form?.end_pais]);

  useEffect(() => {
    if (!form || isForeign) {
      setCepLoading(false);
      return;
    }

    const cep = form.end_cep.replace(/\D+/g, '');
    if (cep.length !== 8) {
      setCepLoading(false);
      return;
    }

    let cancelled = false;
    setCepLoading(true);

    fetch(`https://viacep.com.br/ws/${cep}/json/`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('CEP lookup failed');
        }
        return response.json();
      })
      .then((data) => {
        if (cancelled || data?.erro) {
          return;
        }

        setForm((current) => {
          if (!current || current.end_cep.replace(/\D+/g, '') !== cep) {
            return current;
          }

          return {
            ...current,
            end_rua: data.logradouro ?? '',
            end_bairro: data.bairro ?? '',
            end_cidade: data.localidade ?? '',
            end_estado: data.uf ?? '',
            end_pais: 'Brasil',
          };
        });
      })
      .catch(() => {
        // Ignore CEP lookup failures and keep manual editing available.
      })
      .finally(() => {
        if (!cancelled) {
          setCepLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [form?.end_cep, isForeign]);

  const isLegendario = (participant?.tipo_pessoa ?? participant?.role) === 'legendario';
  const shouldRequireCpf = useMemo(
    () => requiresCpfForProfile({
      tipoPessoa: participant?.tipo_pessoa,
      role: participant?.role,
      documentoTipo: form?.documento_tipo ?? participant?.documento_tipo,
      pais: form?.end_pais ?? participant?.end_pais,
    }),
    [form?.documento_tipo, form?.end_pais, participant?.documento_tipo, participant?.end_pais, participant?.role, participant?.tipo_pessoa],
  );
  const displayRole = participant ? t(resolveDisplayRoleKey(participant.roles, participant.role)) : '';

  const pendingDocuments = useMemo(
    () => participant?.documentos_fire?.filter((documento) => documento.tipo !== 'certidao_antecedentes' && documento.requer_envio) ?? [],
    [participant?.documentos_fire],
  );

  const visibleDocuments = useMemo(
    () => participant?.documentos_fire?.filter(
      (
        documento,
      ): documento is typeof documento & { tipo: 'atestado_medico' | 'certificado_curso_teorico_fire' } => documento.tipo !== 'certidao_antecedentes',
    ) ?? [],
    [participant?.documentos_fire],
  );

  const syncUser = async (user: NonNullable<typeof participant>) => {
    queryClient.setQueryData(['me', 'profile'], user);
    await setUser(user);
  };

  const handleChange = (field: keyof EditableProfile, value: string) => {
    if (field === 'numero_legendario' || field === 'numero_squad') {
      value = value.replace(/\D+/g, '');
    }
    if (field === 'telefone') {
      setForm((current) => (current ? { ...current, telefone: formatPhoneNumber(value, current.telefone_country) } : current));
      return;
    }
    if (field === 'contato_emerg_tel') {
      setForm((current) => (current ? { ...current, contato_emerg_tel: formatPhoneNumber(value, current.contato_emerg_tel_country) } : current));
      return;
    }
    setForm((current) => (current ? { ...current, [field]: value } : current));
  };

  const handleSelectPhoneCountry = (field: 'telefone_country' | 'contato_emerg_tel_country', dialField: 'telefone_dial_code' | 'contato_emerg_tel_dial_code', numberField: 'telefone' | 'contato_emerg_tel') => {
    Alert.alert(
      'País',
      undefined,
      [
        ...PHONE_COUNTRIES.map((option) => ({
          text: option.label,
          onPress: () =>
            setForm((current) => {
              if (!current) return current;
              const currentValue = current[numberField] ?? '';
              return {
                ...current,
                [field]: option.code,
                [dialField]: option.dialCode,
                [numberField]: formatPhoneNumber(currentValue, option.code),
              };
            }),
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );
  };

  const handleToggle = (field: 'comorbidades' | 'cirurgias' | 'medicacao_continua') => {
    setForm((current) => (current ? { ...current, [field]: !current[field] } : current));
  };

  const handleSelectDocumentType = () => {
    Alert.alert(
      t('profile.field_document_type'),
      undefined,
      [
        ...DOCUMENT_TYPE_OPTIONS.map((option) => ({
          text: t(option.labelKey),
          onPress: () => handleChange('documento_tipo', option.value),
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );
  };

  const photoUrl = (() => {
    const raw = (participant?.foto ?? '').trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    const apiUrl = API_URL;
    const baseUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
    return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
  })();

  const pickFromSource = (): Promise<'gallery' | 'files' | null> =>
    new Promise((resolve) => {
      Alert.alert(
        t('profile.pick_source_title'),
        undefined,
        [
          { text: t('profile.pick_source_gallery'), onPress: () => resolve('gallery') },
          { text: t('profile.pick_source_files'), onPress: () => resolve('files') },
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
        ],
      );
    });

  const handlePickFoto = async () => {
    const source = await pickFromSource();
    if (!source) return;

    try {
      let uri: string;
      let name: string;
      let mimeType: string;

      if (source === 'gallery') {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
          allowsEditing: false,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        uri = asset.uri;
        name = asset.fileName ?? 'foto.jpg';
        mimeType = asset.mimeType ?? 'image/jpeg';
      } else {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['image/*'],
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        uri = asset.uri;
        name = asset.name ?? 'foto.jpg';
        mimeType = asset.mimeType ?? 'image/jpeg';
      }

      setUploadingFoto(true);
      const updated = await meService.uploadFoto(uri, name, mimeType);
      await syncUser(updated);
    } catch (error: any) {
      Alert.alert(t('common.error'), error?.response?.data?.error?.message ?? t('profile.photo_error'));
    } finally {
      setUploadingFoto(false);
    }
  };

  const handleSave = async () => {
    if (!form || !participant) return;

    if (senha !== '' && senha.length < 6) {
      Alert.alert(t('profile.password_invalid'), t('profile.password_min_length'));
      return;
    }
    if (senha !== '' && senha !== senhaConfirmacao) {
      Alert.alert(t('profile.password_invalid'), t('profile.passwords_mismatch'));
      return;
    }
    if (participant.requires_aceite_confirmation && (!aceiteTermo || !aceiteLgpd)) {
      Alert.alert(t('profile.error_save'), t('profile.aceite_required'));
      return;
    }
    if (
      isLegendario
      && form.numero_legendario.trim() !== ''
      && form.numero_squad.trim() !== ''
      && form.numero_legendario.trim() === form.numero_squad.trim()
    ) {
      Alert.alert(t('profile.error_save'), t('profile.legendary_squad_numbers_must_differ'));
      return;
    }

    setSaving(true);
    try {
      const normalizedForm = shouldRequireCpf ? form : { ...form, cpf: '' };
      const payloadBase = {
        ...normalizedForm,
        telefone: composePhone({
          country: normalizedForm.telefone_country,
          dialCode: normalizedForm.telefone_dial_code,
          number: normalizedForm.telefone,
        }),
        contato_emerg_tel: composePhone({
          country: normalizedForm.contato_emerg_tel_country,
          dialCode: normalizedForm.contato_emerg_tel_dial_code,
          number: normalizedForm.contato_emerg_tel,
        }),
      };
      const payloadWithSenha = senha !== '' ? { ...payloadBase, senha, senha_confirmacao: senhaConfirmacao } : payloadBase;
      const payload = participant.requires_aceite_confirmation
        ? { ...payloadWithSenha, aceite_termo: aceiteTermo, aceite_lgpd: aceiteLgpd }
        : payloadWithSenha;
      const updated = await meService.saveProfile(payload);
      if (form.idioma) changeLocale(form.idioma);
      await syncUser(updated);
      setSenha('');
      setSenhaConfirmacao('');
      setAceiteTermo(false);
      setAceiteLgpd(false);
      Alert.alert(t('profile.saved_title'), t('profile.saved_message'));
    } catch (error: any) {
      Alert.alert(t('profile.error_save'), error?.response?.data?.error?.message ?? t('profile.error_save_generic'));
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (
    tipo: 'atestado_medico' | 'certificado_curso_teorico_fire',
    eventoId?: number | null,
  ) => {
    if (!participant) return;

    const source = await pickFromSource();
    if (!source) return;

    try {
      let uri: string;
      let name: string;
      let mimeType: string | undefined;

      if (source === 'gallery') {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.9,
          allowsEditing: false,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        uri = asset.uri;
        name = asset.fileName ?? `${tipo}.jpg`;
        mimeType = asset.mimeType ?? 'image/jpeg';
      } else {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['application/pdf', 'image/*'],
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        uri = asset.uri;
        name = asset.name ?? `${tipo}.pdf`;
        mimeType = asset.mimeType ?? undefined;
      }

      setUploadingType(tipo);
      const updated = await meService.uploadDocumento({
        tipo,
        evento_id: eventoId ?? undefined,
        uri,
        name,
        mimeType,
      });
      await syncUser(updated);
      Alert.alert(t('profile.upload_success_title'), t('profile.upload_success_message'));
    } catch (error: any) {
      Sentry.withScope((scope) => {
        scope.setTag('feature', 'document_upload');
        scope.setContext('upload', {
          tipo,
          evento_id: eventoId ?? null,
          http_status: error?.response?.status ?? null,
          server_code: error?.response?.data?.error?.code ?? null,
        });
        Sentry.captureException(error);
      });
      Alert.alert(t('profile.upload_error_title'), error?.response?.data?.error?.message ?? t('profile.upload_error_generic'));
    } finally {
      setUploadingType(null);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      t('profile.logout_title'),
      t('profile.logout_message'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.logout_confirm'),
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            try {
              await api.post('/auth/logout');
            } catch {
              // Proceed even if API call fails.
            }
            await logout();
          },
        },
      ],
    );
  };

  if (!participant || !form) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FloatingOperationalHeader title={t('profile.title')} />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        style={styles.scroll}
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerOffset, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >

      <View style={styles.avatarRow}>
        <TouchableOpacity style={styles.avatar} onPress={handlePickFoto} activeOpacity={0.8} disabled={uploadingFoto}>
          {uploadingFoto ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarText}>{initials(participant.nome)}</Text>
          )}
          <View style={styles.avatarEditBadge}>
            <Text style={styles.avatarEditIcon}>✎</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.avatarInfo}>
          <Text style={styles.userName}>{participant.nome}</Text>
          {!!participant.numero_legendario && (
            <Text style={styles.userLegend}>LGND {participant.numero_legendario}</Text>
          )}
          {!!participant.numero_squad && (
            <Text style={styles.userLegend}>LGND Squad {participant.numero_squad}</Text>
          )}
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{displayRole}</Text>
          </View>
        </View>
      </View>

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_basic')}</Text>
        <Input label={t('profile.field_name')} value={form.nome} onChangeText={(value) => handleChange('nome', value)} />
        <Input label={t('profile.field_email')} value={form.email} onChangeText={(value) => handleChange('email', value)} autoCapitalize="none" keyboardType="email-address" />
        <View style={styles.inlineRow}>
          <View style={[styles.selectContainer, styles.phoneCountryField]}>
            <Text style={styles.selectLabel}>{t('profile.field_country')}</Text>
            <TouchableOpacity activeOpacity={0.8} onPress={() => handleSelectPhoneCountry('telefone_country', 'telefone_dial_code', 'telefone')} style={styles.selectField}>
              <Text style={styles.selectValue}>{PHONE_COUNTRIES.find((item) => item.code === form.telefone_country)?.label ?? form.telefone_country}</Text>
            </TouchableOpacity>
          </View>
          <Input label="DDI" value={form.telefone_dial_code} onChangeText={(value) => handleChange('telefone_dial_code', value.replace(/\D+/g, ''))} containerStyle={styles.phoneDialField} keyboardType="number-pad" />
        </View>
        <Input label={t('profile.field_phone')} value={form.telefone} onChangeText={(value) => handleChange('telefone', value)} keyboardType="phone-pad" />
        <DatePickerField
          label={t('profile.field_birthdate')}
          value={form.data_nascimento}
          onChange={(value) => handleChange('data_nascimento', value)}
        />
        <Input label={t('profile.field_profession')} value={form.profissao} onChangeText={(value) => handleChange('profissao', value)} />
        {isLegendario && (
          <>
            {shouldRequireCpf ? (
              <Input label={t('profile.field_cpf')} value={form.cpf} onChangeText={(value) => handleChange('cpf', value)} keyboardType="number-pad" />
            ) : (
              <>
                <View style={styles.selectContainer}>
                  <Text style={styles.selectLabel}>{t('profile.field_document_type')}</Text>
                  <TouchableOpacity activeOpacity={0.8} onPress={handleSelectDocumentType} style={styles.selectField}>
                    <Text style={[styles.selectValue, !form.documento_tipo && styles.selectPlaceholder]}>
                      {form.documento_tipo || t('profile.document_type_placeholder')}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Input label={t('profile.field_document_number')} value={form.documento_numero} onChangeText={(value) => handleChange('documento_numero', value)} />
              </>
            )}
            <Input label={t('profile.field_legendary_number')} value={form.numero_legendario} onChangeText={(value) => handleChange('numero_legendario', value)} keyboardType="number-pad" />
            <Input label={t('profile.field_squad_number')} value={form.numero_squad} onChangeText={(value) => handleChange('numero_squad', value)} keyboardType="number-pad" />
          </>
        )}
      </Card>

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_address')}</Text>
        <Input
          label={isForeign ? t('profile.field_postal_code') : t('profile.field_zip')}
          value={form.end_cep}
          onChangeText={(value) => handleChange('end_cep', value)}
          keyboardType={isForeign ? 'default' : 'number-pad'}
        />
        {!isForeign && cepLoading && <Text style={styles.helperText}>{t('profile.zip_loading')}</Text>}
        <Input label={t('profile.field_country')} value={form.end_pais} onChangeText={(value) => handleChange('end_pais', value)} />
        <Input label={t('profile.field_street')} value={form.end_rua} onChangeText={(value) => handleChange('end_rua', value)} />
        <View style={styles.inlineRow}>
          <Input label={t('profile.field_number')} value={form.end_numero} onChangeText={(value) => handleChange('end_numero', value)} containerStyle={styles.inlineField} />
          <Input label={t('profile.field_complement')} value={form.end_complemento} onChangeText={(value) => handleChange('end_complemento', value)} containerStyle={styles.inlineField} />
        </View>
        {!isForeign && (
          <Input label={t('profile.field_neighborhood')} value={form.end_bairro} onChangeText={(value) => handleChange('end_bairro', value)} />
        )}
        <View style={styles.inlineRow}>
          <Input label={t('profile.field_city')} value={form.end_cidade} onChangeText={(value) => handleChange('end_cidade', value)} containerStyle={styles.inlineField} />
          {!isForeign && (
            <Input label={t('profile.field_state')} value={form.end_estado} onChangeText={(value) => handleChange('end_estado', value)} containerStyle={styles.inlineFieldSmall} autoCapitalize="characters" />
          )}
        </View>
      </Card>

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_health')}</Text>
        <Input label={t('profile.field_emergency_contact')} value={form.contato_emerg_nome} onChangeText={(value) => handleChange('contato_emerg_nome', value)} />
        <View style={styles.inlineRow}>
          <View style={[styles.selectContainer, styles.phoneCountryField]}>
            <Text style={styles.selectLabel}>{t('profile.field_country')}</Text>
            <TouchableOpacity activeOpacity={0.8} onPress={() => handleSelectPhoneCountry('contato_emerg_tel_country', 'contato_emerg_tel_dial_code', 'contato_emerg_tel')} style={styles.selectField}>
              <Text style={styles.selectValue}>{PHONE_COUNTRIES.find((item) => item.code === form.contato_emerg_tel_country)?.label ?? form.contato_emerg_tel_country}</Text>
            </TouchableOpacity>
          </View>
          <Input label="DDI" value={form.contato_emerg_tel_dial_code} onChangeText={(value) => handleChange('contato_emerg_tel_dial_code', value.replace(/\D+/g, ''))} containerStyle={styles.phoneDialField} keyboardType="number-pad" />
        </View>
        <Input label={t('profile.field_emergency_phone')} value={form.contato_emerg_tel} onChangeText={(value) => handleChange('contato_emerg_tel', value)} keyboardType="phone-pad" />
        <Input label={t('profile.field_relationship')} value={form.contato_emerg_parentesco} onChangeText={(value) => handleChange('contato_emerg_parentesco', value)} />
        <Input label={t('profile.field_allergies')} value={form.alergias} onChangeText={(value) => handleChange('alergias', value)} />
        <Input label={t('profile.field_health_issues')} value={form.problemas_saude} onChangeText={(value) => handleChange('problemas_saude', value)} />
        <View style={styles.inlineRow}>
          <Input label={t('profile.field_weight')} value={form.peso} onChangeText={(value) => handleChange('peso', value)} containerStyle={styles.inlineField} keyboardType="decimal-pad" />
          <Input label={t('profile.field_height')} value={form.altura} onChangeText={(value) => handleChange('altura', value)} containerStyle={styles.inlineField} keyboardType="decimal-pad" />
        </View>
        <TouchableOpacity activeOpacity={0.8} onPress={() => handleToggle('comorbidades')} style={styles.checkboxRow}>
          <MaterialCommunityIcons
            name={form.comorbidades ? 'check-circle' : 'circle-outline'}
            size={22}
            color={form.comorbidades ? colors.brand.primary : colors.text.muted}
          />
          <Text style={styles.checkboxText}>{t('profile.field_comorbidities')}</Text>
        </TouchableOpacity>
        {form.comorbidades && (
          <Input label={t('profile.field_comorbidities_detail')} value={form.comorbidades_detalhe} onChangeText={(value) => handleChange('comorbidades_detalhe', value)} />
        )}
        <TouchableOpacity activeOpacity={0.8} onPress={() => handleToggle('cirurgias')} style={styles.checkboxRow}>
          <MaterialCommunityIcons
            name={form.cirurgias ? 'check-circle' : 'circle-outline'}
            size={22}
            color={form.cirurgias ? colors.brand.primary : colors.text.muted}
          />
          <Text style={styles.checkboxText}>{t('profile.field_surgeries')}</Text>
        </TouchableOpacity>
        {form.cirurgias && (
          <Input label={t('profile.field_surgeries_detail')} value={form.cirurgias_detalhe} onChangeText={(value) => handleChange('cirurgias_detalhe', value)} />
        )}
        <TouchableOpacity activeOpacity={0.8} onPress={() => handleToggle('medicacao_continua')} style={styles.checkboxRow}>
          <MaterialCommunityIcons
            name={form.medicacao_continua ? 'check-circle' : 'circle-outline'}
            size={22}
            color={form.medicacao_continua ? colors.brand.primary : colors.text.muted}
          />
          <Text style={styles.checkboxText}>{t('profile.field_continuous_medication')}</Text>
        </TouchableOpacity>
        {form.medicacao_continua && (
          <Input label={t('profile.field_continuous_medication_detail')} value={form.medicacao_continua_detalhe} onChangeText={(value) => handleChange('medicacao_continua_detalhe', value)} />
        )}
      </Card>

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_access')}</Text>
        <Input
          label={t('profile.field_new_password')}
          value={senha}
          onChangeText={setSenha}
          secure
          autoCapitalize="none"
          placeholder={t('profile.new_password_placeholder')}
        />
        {senha !== '' && (
          <Input
            label={t('profile.field_confirm_password')}
            value={senhaConfirmacao}
            onChangeText={setSenhaConfirmacao}
            secure
            autoCapitalize="none"
          />
        )}
      </Card>

      {participant.requires_aceite_confirmation && (
        <Card style={styles.infoCard}>
          <Text style={styles.sectionLabel}>{t('profile.section_terms')}</Text>
          <Text style={styles.helperText}>{t('profile.aceite_intro')}</Text>
          <TouchableOpacity activeOpacity={0.8} onPress={() => setAceiteTermo((v) => !v)} style={styles.checkboxRow}>
            <MaterialCommunityIcons
              name={aceiteTermo ? 'check-circle' : 'circle-outline'}
              size={22}
              color={aceiteTermo ? colors.brand.primary : colors.text.muted}
            />
            <Text style={styles.checkboxText}>{t('register_civil.term_ack')}</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} onPress={() => setAceiteLgpd((v) => !v)} style={styles.checkboxRow}>
            <MaterialCommunityIcons
              name={aceiteLgpd ? 'check-circle' : 'circle-outline'}
              size={22}
              color={aceiteLgpd ? colors.brand.primary : colors.text.muted}
            />
            <Text style={styles.checkboxText}>{t('register_civil.lgpd_ack')}</Text>
          </TouchableOpacity>
        </Card>
      )}

      <Button
        label={saving ? t('common.saving') : t('profile.save')}
        onPress={handleSave}
        loading={saving}
        fullWidth
      />

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_files')}</Text>
        {visibleDocuments.length ? (
          visibleDocuments.map((documento) => (
            <View key={documento.id} style={styles.documentRow}>
              <View style={styles.documentInfo}>
                <Text style={styles.documentTitle}>{t(documentLabelKey(documento.tipo))}</Text>
                <Text style={[styles.documentStatus, documento.requer_envio && styles.documentStatusPending]}>
                  {documentStatus(documento, t)}
                </Text>
                {!!documento.arquivo_path && (
                  <Text style={styles.documentPath}>{t('profile.doc_file_sent')}</Text>
                )}
              </View>
              <Button
                label={uploadingType === documento.tipo ? t('common.sending') : documento.requer_envio ? t('profile.doc_upload') : t('profile.doc_replace')}
                variant={documento.requer_envio ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => handleUpload(documento.tipo, documento.evento_id)}
                loading={uploadingType === documento.tipo}
              />
            </View>
          ))
        ) : (
          <Text style={styles.helperText}>{t('profile.no_files')}</Text>
        )}

        {!!pendingDocuments.length && (
          <Text style={styles.helperText}>
            {t('profile.files_pending', { count: pendingDocuments.length })}
          </Text>
        )}
      </Card>

      <Card style={styles.infoCard}>
        <Text style={styles.sectionLabel}>{t('profile.section_summary')}</Text>
        {shouldRequireCpf && !!participant.cpf && <InfoRow label={t('profile.cpf_visible')} value={maskCpf(participant.cpf)} />}
        {!shouldRequireCpf && !!participant.documento_tipo && (
          <InfoRow label={t('profile.document_visible')} value={[participant.documento_tipo, participant.documento_numero].filter(Boolean).join(' • ')} />
        )}
        {!!participant.email && <InfoRow label={t('profile.current_email')} value={participant.email} />}
        {!!participant.telefone && <InfoRow label={t('profile.current_phone')} value={participant.telefone} />}
      </Card>

      <TouchableOpacity
        style={[styles.logoutBtn, loggingOut && styles.logoutBtnDisabled]}
        onPress={handleLogout}
        disabled={loggingOut}
        activeOpacity={0.75}
      >
        {loggingOut ? (
          <ActivityIndicator color={colors.brand.primary} size="small" />
        ) : (
          <Text style={styles.logoutText}>{t('profile.logout')}</Text>
        )}
      </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, backgroundColor: colors.background.primary, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.background.primary },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },

  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.background.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  avatarImage: { width: 64, height: 64, borderRadius: 32 },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditIcon: { color: '#fff', fontSize: 11, lineHeight: 14 },
  avatarInfo: { flex: 1, gap: 4 },
  userName: { fontSize: 17, fontWeight: '700', color: colors.text.primary },
  userLegend: { fontSize: 13, fontWeight: '600', color: colors.brand.primary },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(200,16,46,0.12)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1 },

  infoCard: { gap: spacing.sm },
  selectContainer: {
    gap: spacing.xs,
  },
  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background.surface,
    minHeight: 52,
  },
  selectLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  selectValue: {
    fontSize: 15,
    color: colors.text.primary,
    flex: 1,
  },
  selectPlaceholder: {
    color: colors.text.secondary,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.muted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineField: {
    flex: 1,
  },
  phoneCountryField: {
    flex: 1.35,
  },
  phoneDialField: {
    width: 104,
  },
  inlineFieldSmall: {
    width: 96,
  },
  helperText: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  checkboxText: {
    fontSize: 15,
    color: colors.text.primary,
    fontWeight: '600',
  },
  documentRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  documentInfo: {
    flex: 1,
    gap: 2,
  },
  documentTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  documentStatus: {
    fontSize: 13,
    color: colors.status.active,
  },
  documentStatusPending: {
    color: colors.brand.accent,
  },
  documentPath: {
    fontSize: 12,
    color: colors.text.muted,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoLabel: { fontSize: 13, color: colors.text.secondary },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.md,
  },

  logoutBtn: {
    borderWidth: 1,
    borderColor: colors.brand.primary,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  logoutBtnDisabled: { opacity: 0.5 },
  logoutText: { color: colors.brand.primary, fontWeight: '700', fontSize: 15 },

  langRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  langOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  langOptionActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.08)',
  },
  langOptionText: {
    fontSize: 12,
    color: colors.text.secondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  langOptionTextActive: {
    color: colors.brand.primary,
  },
});
