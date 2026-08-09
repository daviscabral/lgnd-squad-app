import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useTranslation } from 'react-i18next';

import { API_URL } from '@/config/api';
import { formatDateTime as formatDateTimeUtil } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FloatingOperationalHeader, useFloatingOperationalHeaderOffset } from '@/components/ui/FloatingOperationalHeader';
import { Input } from '@/components/ui/Input';
import { ScrollRefreshIndicator } from '@/components/ui/ScrollRefreshIndicator';
import { useScrollEndRefresh } from '@/hooks/useScrollEndRefresh';
import { lojaService, LojaConfig, LojaPedido, LojaProduto } from '@/services/loja.service';
import { useAuthStore, canManageLojaEstoque, canManageLojaPedidos } from '@/store/auth.store';
import { useNetworkStore } from '@/store/network.store';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';

type LojaTab = 'catalogo' | 'pedidos' | 'gestao_pedidos' | 'estoque';

type ProdutoFormState = {
  id: number | null;
  nome: string;
  tipo: string;
  tamanho: string;
  ean: string;
  quantidade: string;
  preco: string;
  fotoUri: string;
  fotoNome: string;
  fotoMimeType: string;
  removerFoto: boolean;
};

type ProdutoGroup = {
  tipo: string;
  nome: string;
  fotoUrl: string | null;
  variants: LojaProduto[];
};

const STATUS_OPTIONS = ['pendente', 'aguardando_validacao', 'aprovado', 'preparando', 'pronto_retirada', 'enviado', 'entregue', 'cancelado'];
const STATUS_COLORS: Record<string, string> = {
  pendente: '#f59e0b',
  aguardando_validacao: '#f97316',
  aprovado: '#3b82f6',
  preparando: '#8b5cf6',
  pronto_retirada: '#06b6d4',
  enviado: '#10b981',
  entregue: '#22c55e',
  cancelado: '#ef4444',
};

function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Sob consulta';
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

function formatDate(value: string): string {
  return formatDateTimeUtil(value) || '—';
}

function resolveAssetUrl(path: string | undefined): string | null {
  const raw = (path ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const apiUrl = API_URL;
  const baseUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseUrl}/${raw.replace(/^\/+/, '')}`;
}

function formatEntregaLabel(value: LojaPedido['tipo_entrega']): string {
  return value === 'envio' ? 'Envio' : 'Retirada';
}

function formatPedidoField(value: string | null | undefined, fallback = 'Não informado'): string {
  const normalized = (value ?? '').trim();
  return normalized || fallback;
}

function emptyProdutoForm(): ProdutoFormState {
  return {
    id: null,
    nome: '',
    tipo: '',
    tamanho: 'Tamanho unico',
    ean: '',
    quantidade: '0',
    preco: '',
    fotoUri: '',
    fotoNome: '',
    fotoMimeType: '',
    removerFoto: false,
  };
}

function emptyLojaConfigForm(config?: LojaConfig | null) {
  return {
    enabled: config?.enabled ?? true,
    disabledReason: config?.disabled_reason ?? '',
  };
}

function groupProdutos(produtos: LojaProduto[]): ProdutoGroup[] {
  const grouped = new Map<string, ProdutoGroup>();

  for (const produto of produtos) {
    const key = `${produto.tipo}::${produto.nome}`;
    const existing = grouped.get(key);

    if (existing) {
      existing.variants.push(produto);
      if (!existing.fotoUrl) {
        existing.fotoUrl = resolveAssetUrl(produto.foto_arquivo);
      }
      continue;
    }

    grouped.set(key, {
      tipo: produto.tipo,
      nome: produto.nome,
      fotoUrl: resolveAssetUrl(produto.foto_arquivo),
      variants: [produto],
    });
  }

  return Array.from(grouped.values());
}

export function LojaScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const headerOffset = useFloatingOperationalHeaderOffset(spacing.md);
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isOffline = useNetworkStore((state) => state.isOffline);
  const canOrdersAdmin = canManageLojaPedidos(user);
  const canStockAdmin = canManageLojaEstoque(user);

  const [activeTab, setActiveTab] = useState<LojaTab>('catalogo');
  const [quantidades, setQuantidades] = useState<Record<number, number>>({});
  const [tipoEntrega, setTipoEntrega] = useState<'retirada' | 'envio'>('retirada');
  const [observacoes, setObservacoes] = useState('');
  const [comprovante, setComprovante] = useState<{ uri: string; name: string; mimeType: string } | null>(null);
  const [pedidoCriado, setPedidoCriado] = useState<LojaPedido | null>(null);
  const [selectedPedido, setSelectedPedido] = useState<LojaPedido | null>(null);
  const [pedidoStatus, setPedidoStatus] = useState('pendente');
  const [pedidoObsAdmin, setPedidoObsAdmin] = useState('');
  const [produtoForm, setProdutoForm] = useState<ProdutoFormState>(emptyProdutoForm());
  const [lojaConfigForm, setLojaConfigForm] = useState(() => emptyLojaConfigForm());
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [detailFullImage, setDetailFullImage] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);

  const catalogoQuery = useQuery({
    queryKey: ['loja', 'catalogo'],
    queryFn: lojaService.catalogo,
  });
  const meusPedidosQuery = useQuery({
    queryKey: ['loja', 'meus-pedidos'],
    queryFn: lojaService.meusPedidos,
  });
  const adminPedidosQuery = useQuery({
    queryKey: ['loja', 'admin', 'pedidos'],
    queryFn: () => lojaService.adminPedidos(),
    enabled: canOrdersAdmin,
  });
  const adminProdutosQuery = useQuery({
    queryKey: ['loja', 'admin', 'produtos'],
    queryFn: () => lojaService.adminProdutos(),
    enabled: canStockAdmin,
  });
  const scrollRefresh = useScrollEndRefresh({
    enabled: !isOffline,
    onRefresh: async () => {
      const tasks: Array<Promise<unknown>> = [catalogoQuery.refetch(), meusPedidosQuery.refetch()];
      if (canOrdersAdmin) {
        tasks.push(adminPedidosQuery.refetch());
      }
      if (canStockAdmin) {
        tasks.push(adminProdutosQuery.refetch());
      }
      await Promise.all(tasks);
    },
  });

  const gerarPixMutation = useMutation({
    mutationFn: async () => {
      const itens = selectedItens();
      if (itens.length === 0) throw new Error('Selecione ao menos um item.');
      const pixData = await lojaService.pixPreview(itens);
      if (!pixData?.pix?.configured) {
        Alert.alert('PIX indisponível', 'O PIX da Loja FIRE não está configurado no servidor no momento.');
      }
      const pedido = await lojaService.criarPedido({ itens, tipoEntrega, observacoes });
      return { pix: pixData.pix, valor_total: pixData.valor_total, pedido };
    },
    onSuccess: ({ pedido }) => {
      setPedidoCriado(pedido);
      queryClient.invalidateQueries({ queryKey: ['loja', 'meus-pedidos'] });
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? error?.message ?? 'Não foi possível gerar o PIX agora.');
    },
  });

  const enviarComprovanteMutation = useMutation({
    mutationFn: () => {
      if (!pedidoCriado) throw new Error('Nenhum pedido registrado.');
      if (!comprovante) throw new Error('Selecione o comprovante antes de enviar.');
      return lojaService.enviarComprovante(pedidoCriado.id, {
        comprovanteUri: comprovante.uri,
        comprovanteNome: comprovante.name,
        comprovanteMimeType: comprovante.mimeType,
      });
    },
    onSuccess: () => {
      setPedidoCriado(null);
      setQuantidades({});
      setObservacoes('');
      setComprovante(null);
      gerarPixMutation.reset();
      queryClient.invalidateQueries({ queryKey: ['loja'] });
      Alert.alert('Comprovante enviado', 'Pedido aguardando validação do pagamento.');
      setActiveTab('pedidos');
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? error?.message ?? 'Não foi possível enviar o comprovante.');
    },
  });

  const enviarPedidoComComprovanteMutation = useMutation({
    mutationFn: async () => {
      const itens = selectedItens();
      if (itens.length === 0) throw new Error('Selecione ao menos um item.');
      if (!comprovante) throw new Error('Selecione o comprovante antes de enviar.');
      const pedido = await lojaService.criarPedido({ itens, tipoEntrega, observacoes });
      return lojaService.enviarComprovante(pedido.id, {
        comprovanteUri: comprovante.uri,
        comprovanteNome: comprovante.name,
        comprovanteMimeType: comprovante.mimeType,
      });
    },
    onSuccess: () => {
      setQuantidades({});
      setObservacoes('');
      setComprovante(null);
      queryClient.invalidateQueries({ queryKey: ['loja'] });
      Alert.alert('Pedido enviado', 'Pedido registrado e aguardando validação do pagamento.');
      setActiveTab('pedidos');
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? error?.message ?? 'Não foi possível enviar o pedido.');
    },
  });

  const updatePedidoMutation = useMutation({
    mutationFn: () => {
      if (!selectedPedido) throw new Error('Selecione um pedido.');
      return lojaService.atualizarPedido(selectedPedido.id, {
        status: pedidoStatus,
        observacoes_admin: pedidoObsAdmin,
      });
    },
    onSuccess: (pedido) => {
      setSelectedPedido(pedido);
      queryClient.invalidateQueries({ queryKey: ['loja', 'admin', 'pedidos'] });
      queryClient.invalidateQueries({ queryKey: ['loja', 'meus-pedidos'] });
      Alert.alert('Pedido atualizado', 'O status foi salvo.');
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? 'Não foi possível atualizar o pedido.');
    },
  });

  const saveProdutoMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        nome: produtoForm.nome.trim(),
        tipo: produtoForm.tipo.trim(),
        tamanho: produtoForm.tamanho.trim(),
        ean: produtoForm.ean.trim(),
        quantidade: Number.parseInt(produtoForm.quantidade || '0', 10) || 0,
        preco: produtoForm.preco.trim(),
        fotoUri: produtoForm.fotoUri || undefined,
        fotoNome: produtoForm.fotoNome || undefined,
        fotoMimeType: produtoForm.fotoMimeType || undefined,
        removerFoto: produtoForm.removerFoto,
      };
      if (produtoForm.id) {
        return lojaService.atualizarProduto(produtoForm.id, payload);
      }
      return lojaService.criarProduto(payload);
    },
    onSuccess: () => {
      setProdutoForm(emptyProdutoForm());
      queryClient.invalidateQueries({ queryKey: ['loja', 'admin', 'produtos'] });
      queryClient.invalidateQueries({ queryKey: ['loja', 'catalogo'] });
      Alert.alert('Produto salvo', 'O estoque da loja foi atualizado.');
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? 'Não foi possível salvar o produto.');
    },
  });

  const toggleProdutoMutation = useMutation({
    mutationFn: (id: number) => lojaService.toggleProduto(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loja', 'admin', 'produtos'] });
      queryClient.invalidateQueries({ queryKey: ['loja', 'catalogo'] });
    },
  });

  const removerProdutoMutation = useMutation({
    mutationFn: (id: number) => lojaService.removerProduto(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loja', 'admin', 'produtos'] });
      queryClient.invalidateQueries({ queryKey: ['loja', 'catalogo'] });
      setProdutoForm(emptyProdutoForm());
    },
  });

  const updateLojaConfigMutation = useMutation({
    mutationFn: () => lojaService.atualizarConfig({
      enabled: lojaConfigForm.enabled,
      disabled_reason: lojaConfigForm.disabledReason,
    }),
    onSuccess: (config) => {
      setLojaConfigForm(emptyLojaConfigForm(config));
      queryClient.invalidateQueries({ queryKey: ['loja', 'catalogo'] });
      Alert.alert(
        config.enabled ? 'Loja habilitada' : 'Loja desabilitada',
        config.enabled ? 'A loja voltou a ficar disponível no app.' : 'A loja foi desabilitada para os participantes.',
      );
    },
    onError: (error: any) => {
      Alert.alert('Erro', error?.response?.data?.error?.message ?? 'Não foi possível atualizar a configuração da loja.');
    },
  });

  useEffect(() => {
    if (!selectedPedido) return;
    setPedidoStatus(selectedPedido.status);
    setPedidoObsAdmin(selectedPedido.observacoes_admin ?? '');
  }, [selectedPedido]);

  useEffect(() => {
    setLojaConfigForm(emptyLojaConfigForm(catalogoQuery.data?.config ?? null));
  }, [catalogoQuery.data?.config]);

  const produtos = catalogoQuery.data?.produtos ?? [];
  // "Store disabled" must only be shown when the API explicitly reports
  // config.enabled === false. Treating any missing-data state (including a
  // 401/403/5xx from a permission or server bug) as "disabled" masks real
  // errors as if they were an intentional store-disabled state — that
  // masking is what hid the JWT roles-fallback bug behind a misleading
  // "loja desabilitada" message.
  const hasCatalogoData = catalogoQuery.data !== undefined;
  const lojaConfig = catalogoQuery.data?.config ?? null;
  const isLojaEnabled = lojaConfig?.enabled ?? true;
  const lojaDisabledReason = lojaConfig?.disabled_reason?.trim() || '';
  const showOfflineStoreNotice = isOffline;
  const showStoreDisabledNotice = !showOfflineStoreNotice && hasCatalogoData && !isLojaEnabled;
  const showStoreErrorNotice = !showOfflineStoreNotice && !showStoreDisabledNotice && catalogoQuery.isError;
  const showStoreUnavailableNotice = showOfflineStoreNotice || showStoreDisabledNotice || showStoreErrorNotice;
  const storeNoticeTitle = showOfflineStoreNotice
    ? t('shop.offline.title')
    : showStoreErrorNotice
      ? t('shop.error.title')
      : t('shop.disabled.title');
  const storeNoticeMessage = showOfflineStoreNotice
    ? t('shop.offline.message')
    : showStoreErrorNotice
      ? t('shop.error.message')
      : t('shop.disabled.message');
  const produtosAgrupados = groupProdutos(produtos);
  const meusPedidos = meusPedidosQuery.data ?? catalogoQuery.data?.meus_pedidos ?? [];
  const adminPedidos = adminPedidosQuery.data?.pedidos ?? [];
  const adminCounts = adminPedidosQuery.data?.counts ?? {};
  const adminProdutos = adminProdutosQuery.data?.produtos ?? [];

  function resolveStatusLabel(status: string): string {
    return t(`shop.status.${status}` as any);
  }

  function selectedItens() {
    return Object.entries(quantidades)
      .map(([produtoId, quantidade]) => ({ produto_id: Number(produtoId), quantidade }))
      .filter((item) => item.quantidade > 0);
  }

  const itensSelecionados = selectedItens();
  const totalSelecionado = itensSelecionados.reduce((sum, item) => {
    const produto = produtos.find((entry) => entry.id === item.produto_id);
    return sum + ((produto?.preco ?? 0) * item.quantidade);
  }, 0);

  useEffect(() => {
    if (!pedidoCriado) {
      gerarPixMutation.reset();
    }
    setPixCopied(false);
  }, [quantidades, tipoEntrega, pedidoCriado]);

  function pickComprovante() {
    return new Promise<void>((resolve) => {
      Alert.alert(
        'Comprovante de pagamento',
        undefined,
        [
          {
            text: 'Álbum de fotos',
            onPress: async () => {
              const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                quality: 0.9,
                allowsEditing: false,
              });
              if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                setComprovante({
                  uri: asset.uri,
                  name: asset.fileName ?? 'comprovante.jpg',
                  mimeType: asset.mimeType ?? 'image/jpeg',
                });
              }
              resolve();
            },
          },
          {
            text: 'Arquivos',
            onPress: async () => {
              const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'image/*'],
                copyToCacheDirectory: true,
                multiple: false,
              });
              if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                const mime = asset.mimeType ?? 'application/octet-stream';
                const ext = mime === 'application/pdf' ? '.pdf' : '.jpg';
                setComprovante({
                  uri: asset.uri,
                  name: asset.name ?? `comprovante${ext}`,
                  mimeType: mime,
                });
              }
              resolve();
            },
          },
          { text: 'Cancelar', style: 'cancel', onPress: () => resolve() },
        ],
      );
    });
  }

  async function pickFoto() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setProdutoForm((current) => ({
      ...current,
      fotoUri: asset.uri,
      fotoNome: asset.name ?? 'produto.jpg',
      fotoMimeType: asset.mimeType ?? 'image/jpeg',
      removerFoto: false,
    }));
  }

  async function copyPixPayload(payload: string) {
    await Clipboard.setStringAsync(payload);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 1800);
  }

  function applyProduto(produto: LojaProduto) {
    setProdutoForm({
      id: produto.id,
      nome: produto.nome,
      tipo: produto.tipo,
      tamanho: produto.tamanho,
      ean: produto.ean,
      quantidade: String(produto.quantidade),
      preco: produto.preco !== null ? String(produto.preco) : '',
      fotoUri: '',
      fotoNome: '',
      fotoMimeType: '',
      removerFoto: false,
    });
    setActiveTab('estoque');
  }

  function updateQuantidade(produtoId: number, diff: number) {
    const maxStock = produtos.find((p) => p.id === produtoId)?.quantidade ?? 999;
    setQuantidades((current) => {
      const next = Math.max(0, Math.min(maxStock, (current[produtoId] ?? 0) + diff));
      return { ...current, [produtoId]: next };
    });
  }

  const tabs: Array<{ key: LojaTab; label: string }> = [
    { key: 'catalogo', label: 'Loja' },
    { key: 'pedidos', label: 'Meus pedidos' },
  ];
  if (canOrdersAdmin) tabs.push({ key: 'gestao_pedidos', label: 'Gestão pedidos' });
  if (canStockAdmin) tabs.push({ key: 'estoque', label: 'Estoque' });

  return (
    <View style={styles.screen}>
      <FloatingOperationalHeader title="Loja FIRE" />
      <ScrollRefreshIndicator visible={scrollRefresh.isRefreshing} topOffset={headerOffset + spacing.xs} />
      <ScrollView
        onScroll={scrollRefresh.onScroll}
        scrollEventThrottle={scrollRefresh.scrollEventThrottle}
        contentContainerStyle={{
          paddingTop: headerOffset,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.md,
          gap: spacing.md,
        }}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabChip, activeTab === tab.key && styles.tabChipActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabChipText, activeTab === tab.key && styles.tabChipTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {activeTab === 'catalogo' && (
          <>
            {(catalogoQuery.isLoading || catalogoQuery.isFetching) ? (
              <Card><Text style={styles.muted}>Carregando catálogo...</Text></Card>
            ) : showStoreUnavailableNotice ? (
              <Card style={styles.storeDisabledCard}>
                {showOfflineStoreNotice || showStoreErrorNotice ? (
                  <>
                    <View style={styles.storeDisabledHeader}>
                      <MaterialCommunityIcons name="alert-circle-outline" size={28} color={colors.brand.accent} />
                      <Text style={styles.storeDisabledTitle}>{storeNoticeTitle}</Text>
                    </View>
                    <Text style={styles.storeDisabledText}>{storeNoticeMessage}</Text>
                    {showStoreErrorNotice ? (
                      <Button
                        label={t('shop.error.retry')}
                        variant="secondary"
                        loading={catalogoQuery.isFetching}
                        onPress={() => catalogoQuery.refetch()}
                      />
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.storeDisabledReasonText}>
                    {lojaDisabledReason || storeNoticeMessage}
                  </Text>
                )}
                {canStockAdmin && showStoreDisabledNotice ? (
                  <Text style={styles.helperText}>
                    A configuração pode ser alterada na aba Estoque, em "Status da loja no app".
                  </Text>
                ) : null}
              </Card>
            ) : (
              <>
                {produtosAgrupados.map((grupo) => (
                  <Card key={`${grupo.tipo}-${grupo.nome}`} style={styles.productCard}>
                    <View style={styles.productHeader}>
                      <View style={styles.productMeta}>
                        <Text style={styles.productSectionLabel}>{grupo.tipo}</Text>
                        <Text style={styles.productName}>{grupo.nome}</Text>
                      </View>
                      {grupo.fotoUrl ? (
                        <TouchableOpacity activeOpacity={0.9} onPress={() => setLightboxImage(grupo.fotoUrl)}>
                          <Image source={{ uri: grupo.fotoUrl }} style={styles.productImage} />
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <View style={styles.variantList}>
                      {grupo.variants.map((produto) => {
                        const qtd = quantidades[produto.id] ?? 0;
                        const esgotado = produto.quantidade === 0;
                        const atMax = qtd >= produto.quantidade;
                        return (
                          <View key={produto.id} style={styles.variantRow}>
                            <View style={styles.variantMeta}>
                              <Text style={[styles.variantSize, esgotado && styles.textDisabled]}>
                                {produto.tamanho === 'Tamanho unico' ? 'Único' : produto.tamanho}
                              </Text>
                              <Text style={styles.variantPrice}>{formatMoney(produto.preco)}</Text>
                              {!esgotado && produto.quantidade <= 5 ? (
                                <Text style={styles.stockWarning}>Apenas {produto.quantidade} disponível</Text>
                              ) : null}
                            </View>
                            {esgotado ? (
                              <Text style={styles.stockEsgotado}>Esgotado</Text>
                            ) : (
                              <View style={styles.quantityRow}>
                                <Button label="−" size="sm" variant="secondary" onPress={() => updateQuantidade(produto.id, -1)} />
                                <Text style={styles.quantityValue}>{qtd}</Text>
                                <Button label="+" size="sm" onPress={() => updateQuantidade(produto.id, 1)} disabled={atMax} />
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </Card>
                ))}
                <Card>
                  <Text style={styles.sectionTitle}>Fechar pedido</Text>
                  <View style={styles.choiceRow}>
                    <TouchableOpacity
                      style={[styles.choiceChip, tipoEntrega === 'retirada' && styles.choiceChipActive]}
                      onPress={() => setTipoEntrega('retirada')}
                    >
                      <Text style={styles.choiceChipText}>Retirada</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.choiceChip, tipoEntrega === 'envio' && styles.choiceChipActive]}
                      onPress={() => setTipoEntrega('envio')}
                    >
                      <Text style={styles.choiceChipText}>Envio</Text>
                    </TouchableOpacity>
                  </View>
                  <Input
                    label="Observações"
                    value={observacoes}
                    onChangeText={setObservacoes}
                    multiline
                    numberOfLines={3}
                  />
                  <View style={styles.checkoutBlock}>
                    <Text style={styles.blockTitle}>Resumo</Text>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Itens selecionados</Text>
                      <Text style={styles.summaryValue}>{itensSelecionados.length}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Total estimado</Text>
                      <Text style={styles.summaryValue}>{formatMoney(totalSelecionado)}</Text>
                    </View>
                    {itensSelecionados.length === 0 ? (
                      <Text style={styles.helperText}>Escolha ao menos um item acima para liberar o pagamento.</Text>
                    ) : null}
                  </View>

                  {pedidoCriado ? (
                    <View style={styles.checkoutBlock}>
                      <Text style={styles.blockTitle}>Pedido registrado</Text>
                      <Text style={styles.helperText}>
                        Pedido #{pedidoCriado.id} criado. Após pagar, envie o comprovante para confirmar.
                      </Text>
                      {gerarPixMutation.data?.pix?.configured && gerarPixMutation.data.pix.payload ? (
                        <View style={styles.pixBox}>
                          <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={() => copyPixPayload(gerarPixMutation.data!.pix.payload!)}
                            style={styles.pixQrButton}
                          >
                            <View style={styles.pixQrWrap}>
                              <QRCode
                                value={gerarPixMutation.data.pix.payload}
                                size={180}
                                color="#000000"
                                backgroundColor="#FFFFFF"
                              />
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={() => copyPixPayload(gerarPixMutation.data!.pix.payload!)}
                            style={styles.pixCodeButton}
                          >
                            <Text style={styles.pixCode}>{gerarPixMutation.data.pix.payload}</Text>
                            <MaterialCommunityIcons name="content-copy" size={18} color={colors.brand.accent} />
                          </TouchableOpacity>
                          <Text style={styles.pixHint}>
                            Toque no QR code, no código PIX ou no ícone para copiar.
                          </Text>
                          {pixCopied ? <Text style={styles.pixCopied}>Código PIX copiado.</Text> : null}
                        </View>
                      ) : null}
                      <Button
                        label={comprovante ? `Comprovante: ${comprovante.name}` : 'Selecionar comprovante'}
                        variant="secondary"
                        onPress={pickComprovante}
                        fullWidth
                      />
                      <Button
                        label="Confirmar pagamento"
                        fullWidth
                        disabled={!comprovante}
                        loading={enviarComprovanteMutation.isPending}
                        onPress={() => enviarComprovanteMutation.mutate()}
                      />
                      <Button
                        label="Novo pedido"
                        variant="ghost"
                        fullWidth
                        onPress={() => {
                          setPedidoCriado(null);
                          gerarPixMutation.reset();
                          setComprovante(null);
                        }}
                      />
                    </View>
                  ) : (
                    <>
                      <View style={styles.checkoutBlock}>
                        <Text style={styles.blockTitle}>Pagamento via PIX</Text>
                        <Text style={styles.helperText}>
                          Gere o PIX para conferir o valor. O pedido é registrado automaticamente.
                        </Text>
                        <Button
                          label="Gerar PIX e registrar pedido"
                          variant="secondary"
                          fullWidth
                          disabled={itensSelecionados.length === 0}
                          loading={gerarPixMutation.isPending}
                          onPress={() => gerarPixMutation.mutate()}
                        />
                      </View>

                      <View style={styles.checkoutBlock}>
                        <Text style={styles.blockTitle}>Já paguei</Text>
                        <Text style={styles.helperText}>
                          Selecione o comprovante e envie o pedido diretamente, sem precisar gerar o PIX.
                        </Text>
                        <Button
                          label={comprovante ? `Comprovante: ${comprovante.name}` : 'Selecionar comprovante'}
                          variant="secondary"
                          onPress={pickComprovante}
                          fullWidth
                        />
                        {comprovante ? (
                          <Button
                            label="Enviar pedido com comprovante"
                            fullWidth
                            disabled={itensSelecionados.length === 0}
                            loading={enviarPedidoComComprovanteMutation.isPending}
                            onPress={() => enviarPedidoComComprovanteMutation.mutate()}
                          />
                        ) : null}
                      </View>
                    </>
                  )}
                </Card>
              </>
            )}
          </>
        )}

        {activeTab === 'pedidos' && (
          <>
            {meusPedidos.map((pedido) => (
              <PedidoCard
                key={pedido.id}
                pedido={pedido}
                onPress={() => setSelectedPedido(pedido)}
                statusLabel={resolveStatusLabel(pedido.status)}
                statusColor={STATUS_COLORS[pedido.status] ?? colors.text.secondary}
              />
            ))}
            {!meusPedidos.length && (
              <Card><Text style={styles.muted}>Você ainda não tem pedidos na Loja FIRE.</Text></Card>
            )}
          </>
        )}

        {activeTab === 'gestao_pedidos' && canOrdersAdmin && (
          <>
            <Card>
              <Text style={styles.sectionTitle}>Visão rápida</Text>
              <View style={styles.countGrid}>
                {STATUS_OPTIONS.map((status) => (
                  <View key={status} style={styles.countCard}>
                    <Text style={styles.countValue}>{adminCounts[status] ?? 0}</Text>
                    <Text style={styles.countLabel}>{resolveStatusLabel(status)}</Text>
                  </View>
                ))}
              </View>
            </Card>
            {adminPedidos.map((pedido) => (
              <PedidoCard
                key={pedido.id}
                pedido={pedido}
                onPress={() => setSelectedPedido(pedido)}
                admin
                statusLabel={resolveStatusLabel(pedido.status)}
                statusColor={STATUS_COLORS[pedido.status] ?? colors.text.secondary}
              />
            ))}
            {!adminPedidos.length && (
              <Card><Text style={styles.muted}>Nenhum pedido encontrado.</Text></Card>
            )}
          </>
        )}

        {activeTab === 'estoque' && canStockAdmin && (
          <>
            <Card>
              <Text style={styles.sectionTitle}>Status da loja no app</Text>
              <View style={styles.choiceRow}>
                <TouchableOpacity
                  style={[styles.choiceChip, lojaConfigForm.enabled && styles.choiceChipActive]}
                  onPress={() => setLojaConfigForm((current) => ({ ...current, enabled: true }))}
                >
                  <Text style={styles.choiceChipText}>Habilitada</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.choiceChip, !lojaConfigForm.enabled && styles.choiceChipActive]}
                  onPress={() => setLojaConfigForm((current) => ({ ...current, enabled: false }))}
                >
                  <Text style={styles.choiceChipText}>Desabilitada</Text>
                </TouchableOpacity>
              </View>
              <Input
                label="Motivo exibido no app"
                value={lojaConfigForm.disabledReason}
                onChangeText={(value) => setLojaConfigForm((current) => ({ ...current, disabledReason: value }))}
                multiline
                numberOfLines={4}
                placeholder="Ex.: Loja em manutenção até amanhã às 18h."
              />
              <Text style={styles.helperText}>
                Quando desabilitada, a aba Loja continua visível no app, mas o catálogo é substituído por este aviso.
              </Text>
              <Button
                label={lojaConfigForm.enabled ? 'Salvar e habilitar loja' : 'Salvar e desabilitar loja'}
                fullWidth
                loading={updateLojaConfigMutation.isPending}
                onPress={() => updateLojaConfigMutation.mutate()}
              />
            </Card>
            <Card>
              <Text style={styles.sectionTitle}>{produtoForm.id ? 'Editar produto' : 'Novo produto'}</Text>
              <Input label="Nome" value={produtoForm.nome} onChangeText={(value) => setProdutoForm((current) => ({ ...current, nome: value }))} />
              <Input label="Tipo" value={produtoForm.tipo} onChangeText={(value) => setProdutoForm((current) => ({ ...current, tipo: value }))} />
              <Input label="Tamanho" value={produtoForm.tamanho} onChangeText={(value) => setProdutoForm((current) => ({ ...current, tamanho: value }))} />
              <Input label="EAN" value={produtoForm.ean} onChangeText={(value) => setProdutoForm((current) => ({ ...current, ean: value }))} />
              <Input label="Quantidade" keyboardType="numeric" value={produtoForm.quantidade} onChangeText={(value) => setProdutoForm((current) => ({ ...current, quantidade: value }))} />
              <Input label="Preço" keyboardType="decimal-pad" value={produtoForm.preco} onChangeText={(value) => setProdutoForm((current) => ({ ...current, preco: value }))} />
              <Button
                label={produtoForm.fotoNome ? `Foto: ${produtoForm.fotoNome}` : 'Selecionar foto'}
                variant="secondary"
                fullWidth
                onPress={pickFoto}
              />
              {produtoForm.id ? (
                <Button
                  label={produtoForm.removerFoto ? 'Foto será removida' : 'Remover foto atual'}
                  variant="ghost"
                  fullWidth
                  onPress={() => setProdutoForm((current) => ({ ...current, removerFoto: !current.removerFoto }))}
                />
              ) : null}
              <Button
                label={produtoForm.id ? 'Salvar produto' : 'Adicionar produto'}
                fullWidth
                loading={saveProdutoMutation.isPending}
                onPress={() => saveProdutoMutation.mutate()}
              />
              {produtoForm.id ? (
                <Button label="Cancelar edição" variant="ghost" fullWidth onPress={() => setProdutoForm(emptyProdutoForm())} />
              ) : null}
            </Card>
            {adminProdutos.map((produto) => (
              <Card key={produto.id}>
                <View style={styles.stockRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{produto.nome}</Text>
                    <Text style={styles.productInfo}>{produto.tipo} • {produto.tamanho}</Text>
                    <Text style={styles.productInfo}>Estoque: {produto.quantidade} • {formatMoney(produto.preco)}</Text>
                    {resolveAssetUrl(produto.foto_arquivo) ? (
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => setLightboxImage(resolveAssetUrl(produto.foto_arquivo))}
                        style={styles.stockImageButton}
                      >
                        <Image source={{ uri: resolveAssetUrl(produto.foto_arquivo)! }} style={styles.stockImage} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <View style={styles.stockActions}>
                    <Button label={produto.ativo ? 'Desativar' : 'Ativar'} size="sm" variant="secondary" onPress={() => toggleProdutoMutation.mutate(produto.id)} />
                    <Button label="Editar" size="sm" onPress={() => applyProduto(produto)} />
                    <Button
                      label="Remover"
                      size="sm"
                      variant="danger"
                      onPress={() => Alert.alert('Remover produto', 'Confirmar remoção deste produto?', [
                        { text: 'Cancelar' },
                        { text: 'Remover', style: 'destructive', onPress: () => removerProdutoMutation.mutate(produto.id) },
                      ])}
                    />
                  </View>
                </View>
              </Card>
            ))}
          </>
        )}

      </ScrollView>

      <Modal visible={!!selectedPedido} transparent animationType="slide" onRequestClose={() => {
        if (detailFullImage) { setDetailFullImage(null); } else { setSelectedPedido(null); }
      }}>
        {detailFullImage ? (
          <View style={styles.lightboxOverlay}>
            <TouchableOpacity activeOpacity={1} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onPress={() => setDetailFullImage(null)}>
              <Image source={{ uri: detailFullImage }} style={styles.lightboxImage} resizeMode="contain" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.lightboxClose} onPress={() => setDetailFullImage(null)}>
              <MaterialCommunityIcons name="close" size={24} color={colors.text.primary} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.detailOverlay}>
            <TouchableOpacity style={styles.detailOverlayDismiss} activeOpacity={1} onPress={() => setSelectedPedido(null)} />
            <View style={styles.detailSheet}>
              <View style={styles.detailHandle} />
              <ScrollView contentContainerStyle={styles.detailSheetContent} keyboardShouldPersistTaps="handled">
                {selectedPedido ? (
                  <>
                    <View style={styles.detailHeader}>
                      <View style={styles.detailMetaBlock}>
                        <Text style={styles.sectionTitle}>Pedido #{selectedPedido.id}</Text>
                        <Text style={styles.detailMuted}>
                          {formatEntregaLabel(selectedPedido.tipo_entrega)} • {resolveStatusLabel(selectedPedido.status)} • {formatDate(selectedPedido.criado_em)}
                        </Text>
                        <Text style={styles.productPrice}>{formatMoney(selectedPedido.valor_total)}</Text>
                      </View>
                      <TouchableOpacity onPress={() => setSelectedPedido(null)} style={styles.detailCloseBtn}>
                        <MaterialCommunityIcons name="close" size={20} color={colors.text.secondary} />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.detailSectionCard}>
                      <Text style={styles.detailSectionTitle}>Dados do usuario</Text>
                      <View style={styles.detailFieldsGrid}>
                        <DetailField label="Nome" value={formatPedidoField(selectedPedido.nome)} />
                        <DetailField label="Numero" value={formatPedidoField(selectedPedido.numero_legendario, 'Sem numero')} />
                        <DetailField label="Email" value={formatPedidoField(selectedPedido.email)} />
                        <DetailField label="Telefone" value={formatPedidoField(selectedPedido.telefone)} />
                        <DetailField label="Manada" value={formatPedidoField(selectedPedido.manada)} />
                      </View>
                    </View>
                    <View style={styles.detailSectionCard}>
                      <Text style={styles.detailSectionTitle}>Endereco</Text>
                      <View style={styles.detailFieldsGrid}>
                        <DetailField label="Entrega" value={formatEntregaLabel(selectedPedido.tipo_entrega)} />
                        <DetailField label="Endereco completo" value={formatPedidoField(selectedPedido.endereco, 'Sem endereco cadastrado')} />
                        <DetailField
                          label="Cidade / Estado"
                          value={formatPedidoField(
                            [selectedPedido.cidade, selectedPedido.estado].filter(Boolean).join(' / '),
                            'Nao informado',
                          )}
                        />
                      </View>
                    </View>
                    {selectedPedido.observacoes ? (
                      <View style={styles.detailSectionCard}>
                        <Text style={styles.detailSectionTitle}>Observacoes do pedido</Text>
                        <Text style={styles.detailText}>{selectedPedido.observacoes}</Text>
                      </View>
                    ) : null}
                    <View style={styles.detailSectionCard}>
                      <Text style={styles.detailSectionTitle}>Itens</Text>
                    {selectedPedido.itens.map((item) => (
                      <View key={`${selectedPedido.id}-${item.id}-${item.produto_id}`} style={styles.detailItem}>
                        <Text style={styles.detailText}>{item.produto_nome}</Text>
                        <Text style={styles.detailMuted}>{item.quantidade}x • {item.produto_tamanho}</Text>
                      </View>
                    ))}
                    </View>
                    {selectedPedido.comprovante_arquivo ? (() => {
                      const comprovanteUrl = resolveAssetUrl(selectedPedido.comprovante_arquivo);
                      const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(selectedPedido.comprovante_arquivo);
                      return comprovanteUrl ? (
                        <View style={styles.detailSectionCard}>
                          <Text style={styles.detailSectionTitle}>Comprovante</Text>
                          {isImage ? (
                            <TouchableOpacity activeOpacity={0.85} onPress={() => setDetailFullImage(comprovanteUrl)} style={styles.comprovanteThumbButton}>
                              <Image source={{ uri: comprovanteUrl }} style={styles.comprovanteThumb} resizeMode="cover" />
                            </TouchableOpacity>
                          ) : (
                            <TouchableOpacity
                              activeOpacity={0.85}
                              onPress={() => Linking.openURL(comprovanteUrl)}
                              style={styles.comprovanteFileButton}
                            >
                              <MaterialCommunityIcons name="file-document-outline" size={20} color={colors.brand.accent} />
                              <Text style={styles.comprovanteFileLabel}>Ver comprovante</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      ) : null;
                    })() : null}
                    {canOrdersAdmin ? (
                      <>
                        <Text style={styles.fieldLabel}>Status</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
                          {STATUS_OPTIONS.map((status) => (
                            <TouchableOpacity
                              key={status}
                              style={[styles.choiceChip, pedidoStatus === status && styles.choiceChipActive]}
                              onPress={() => setPedidoStatus(status)}
                            >
                              <Text style={styles.choiceChipText}>{resolveStatusLabel(status)}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                        <Text style={styles.fieldLabel}>Observações administrativas</Text>
                        <TextInput
                          value={pedidoObsAdmin}
                          onChangeText={setPedidoObsAdmin}
                          multiline
                          numberOfLines={4}
                          style={styles.textArea}
                          placeholder="Anotações internas"
                          placeholderTextColor={colors.text.muted}
                        />
                        <Button label="Salvar status" fullWidth loading={updatePedidoMutation.isPending} onPress={() => updatePedidoMutation.mutate()} />
                      </>
                    ) : null}
                  </>
                ) : null}
              </ScrollView>
            </View>
          </View>
        )}
      </Modal>

      <Modal visible={!!lightboxImage} transparent animationType="fade" onRequestClose={() => setLightboxImage(null)}>
        <TouchableOpacity style={styles.lightboxOverlay} activeOpacity={1} onPress={() => setLightboxImage(null)}>
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            {lightboxImage ? <Image source={{ uri: lightboxImage }} style={styles.lightboxImage} resizeMode="contain" /> : null}
          </TouchableOpacity>
          <TouchableOpacity style={styles.lightboxClose} onPress={() => setLightboxImage(null)}>
            <MaterialCommunityIcons name="close" size={24} color={colors.text.primary} />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function PedidoCard({
  pedido,
  onPress,
  admin = false,
  statusLabel,
  statusColor,
}: {
  pedido: LojaPedido;
  onPress: () => void;
  admin?: boolean;
  statusLabel: string;
  statusColor: string;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <Card>
        <View style={styles.detailHeader}>
          <Text style={styles.productName}>Pedido #{pedido.id}</Text>
          <Text style={[styles.statusPill, { color: statusColor }]}>{statusLabel}</Text>
        </View>
        <Text style={styles.productInfo}>{pedido.tipo_entrega} • {formatDate(pedido.criado_em)}</Text>
        <Text style={styles.productPrice}>{formatMoney(pedido.valor_total)}</Text>
        <Text style={styles.detailMuted}>{pedido.itens.length} item(ns)</Text>
        {admin ? <Text style={styles.detailMuted}>{pedido.nome} • {pedido.numero_legendario || 'Sem número'}</Text> : null}
      </Card>
    </TouchableOpacity>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailField}>
      <Text style={styles.detailFieldLabel}>{label}</Text>
      <Text style={styles.detailFieldValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  tabsRow: {
    gap: spacing.sm,
  },
  tabChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  tabChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  tabChipText: {
    color: colors.text.secondary,
    fontWeight: '700',
  },
  tabChipTextActive: {
    color: colors.text.primary,
  },
  sectionTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: spacing.md,
  },
  storeDisabledCard: {
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.brand.accent,
    backgroundColor: colors.background.surface,
  },
  storeDisabledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  storeDisabledTitle: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  storeDisabledText: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 20,
  },
  storeDisabledReasonBox: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  storeDisabledReasonLabel: {
    color: colors.brand.accent,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  storeDisabledReasonText: {
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 20,
  },
  muted: {
    color: colors.text.secondary,
  },
  productCard: {
    gap: spacing.md,
  },
  productHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  productMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  productSectionLabel: {
    color: colors.brand.accent,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  productName: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  productInfo: {
    color: colors.text.secondary,
  },
  productPrice: {
    color: colors.brand.accent,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  variantList: {
    gap: spacing.sm,
  },
  variantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  variantMeta: {
    flex: 1,
    gap: 2,
  },
  variantSize: {
    color: colors.text.primary,
    fontWeight: '700',
  },
  variantPrice: {
    color: colors.text.secondary,
    fontSize: 13,
  },
  stockWarning: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '600',
  },
  stockEsgotado: {
    color: colors.text.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  textDisabled: {
    color: colors.text.muted,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: colors.background.elevated,
  },
  stockImageButton: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
  },
  stockImage: {
    width: 88,
    height: 88,
    borderRadius: 10,
    backgroundColor: colors.background.elevated,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'flex-end',
  },
  quantityValue: {
    minWidth: 24,
    textAlign: 'center',
    color: colors.text.primary,
    fontWeight: '700',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  choiceChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  choiceChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: 'rgba(200,16,46,0.18)',
  },
  choiceChipText: {
    color: colors.text.primary,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  checkoutBlock: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  blockTitle: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  helperText: {
    color: colors.text.secondary,
    fontSize: 13,
    lineHeight: 18,
  },
  summaryLabel: {
    color: colors.text.secondary,
  },
  summaryValue: {
    color: colors.text.primary,
    fontWeight: '800',
  },
  pixBox: {
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  pixQrButton: {
    borderRadius: 12,
  },
  pixQrWrap: {
    padding: spacing.sm,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  pixCodeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  pixCode: {
    color: colors.text.secondary,
    fontSize: 12,
    flexShrink: 1,
  },
  pixHint: {
    color: colors.text.secondary,
    fontSize: 12,
    textAlign: 'center',
  },
  pixCopied: {
    color: colors.status.active,
    fontSize: 12,
    fontWeight: '700',
  },
  countGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  countCard: {
    width: '31%',
    minWidth: 90,
    backgroundColor: colors.background.primary,
    borderRadius: 10,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countValue: {
    color: colors.text.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  countLabel: {
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 4,
  },
  detailCard: {
    backgroundColor: colors.background.elevated,
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  detailOverlayDismiss: {
    flex: 1,
  },
  detailSheet: {
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  detailHandle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  detailSheetContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  detailCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailMetaBlock: {
    flex: 1,
    gap: spacing.xs,
  },
  detailSectionCard: {
    gap: spacing.sm,
    padding: spacing.md,
    marginTop: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
  },
  detailSectionTitle: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  detailFieldsGrid: {
    gap: spacing.sm,
  },
  detailField: {
    gap: 4,
  },
  detailFieldLabel: {
    color: colors.text.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailFieldValue: {
    color: colors.text.primary,
    fontSize: 14,
  },
  detailText: {
    color: colors.text.primary,
    marginTop: spacing.xs,
  },
  detailMuted: {
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  detailItem: {
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  comprovanteThumbButton: {
    marginTop: spacing.sm,
    borderRadius: 10,
    overflow: 'hidden',
  },
  comprovanteThumb: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    backgroundColor: colors.background.primary,
  },
  comprovanteFileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background.surface,
    alignSelf: 'flex-start',
  },
  comprovanteFileLabel: {
    color: colors.brand.accent,
    fontWeight: '700',
  },
  fieldLabel: {
    color: colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  textArea: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.background.surface,
    color: colors.text.primary,
    padding: spacing.md,
    textAlignVertical: 'top',
    marginBottom: spacing.md,
  },
  statusPill: {
    color: colors.brand.accent,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  stockRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  stockActions: {
    gap: spacing.sm,
    width: 110,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  lightboxImage: {
    width: 320,
    height: 420,
    maxWidth: '100%',
    maxHeight: '82%',
    borderRadius: 12,
  },
  lightboxClose: {
    position: 'absolute',
    top: 56,
    right: 24,
    padding: spacing.sm,
  },
});
