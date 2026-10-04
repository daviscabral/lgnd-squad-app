import { api, postMultipart } from './api';
import { createFilePart } from '@/utils/multipartFile';

export interface LojaProduto {
  id: number;
  nome: string;
  tipo: string;
  tamanho: string;
  ean: string;
  quantidade: number;
  preco: number | null;
  foto_arquivo: string;
  ativo: boolean;
}

export interface LojaPedidoItem {
  id: number;
  produto_id: number;
  quantidade: number;
  produto_nome: string;
  produto_tipo: string;
  produto_tamanho: string;
  produto_ean: string;
  produto_preco: number | null;
  produto_foto: string;
}

export interface LojaPedido {
  id: number;
  usuario_id: number | null;
  status: string;
  tipo_entrega: 'retirada' | 'envio';
  observacoes: string;
  observacoes_admin: string;
  comprovante_arquivo: string;
  valor_total: number | null;
  criado_em: string;
  nome: string;
  email: string;
  telefone: string;
  numero_legendario: string;
  manada: string;
  cidade: string;
  estado: string;
  endereco: string;
  itens: LojaPedidoItem[];
}

export interface LojaPixData {
  configured: boolean;
  payload: string | null;
  qr: string | null;
  valor: number;
}

export interface LojaConfig {
  enabled: boolean;
  disabled_reason: string;
}

export const lojaService = {
  async catalogo(): Promise<{
    produtos: LojaProduto[];
    meus_pedidos: LojaPedido[];
    can_manage_orders: boolean;
    can_manage_stock: boolean;
    config: LojaConfig;
  }> {
    const { data } = await api.get('/loja/catalogo');
    return data.data;
  },

  async meusPedidos(): Promise<LojaPedido[]> {
    const { data } = await api.get('/loja/meus-pedidos');
    return data.data.pedidos;
  },

  async pixPreview(itens: Array<{ produto_id: number; quantidade: number }>): Promise<{ pix: LojaPixData; valor_total: number }> {
    const { data } = await api.post('/loja/pix-preview', { itens });
    return data.data;
  },

  async criarPedido(params: {
    itens: Array<{ produto_id: number; quantidade: number }>;
    tipoEntrega: 'retirada' | 'envio';
    observacoes?: string;
  }): Promise<LojaPedido> {
    const { data } = await api.post(
      '/loja/pedidos',
      {
        itens: params.itens,
        tipo_entrega: params.tipoEntrega,
        observacoes: params.observacoes?.trim() ?? '',
      },
      { timeout: 30_000 },
    );
    return data.data.pedido;
  },

  async enviarComprovante(
    pedidoId: number,
    params: { comprovanteUri: string; comprovanteNome: string; comprovanteMimeType: string },
  ): Promise<LojaPedido> {
    const form = new FormData();
    form.append('comprovante', createFilePart({
      uri: params.comprovanteUri,
      name: params.comprovanteNome,
      type: params.comprovanteMimeType,
    }) as any);
    const result = await postMultipart<{ ok: boolean; data: { pedido: LojaPedido } }>(
      `/loja/pedido/comprovante?id=${pedidoId}`,
      form,
      { timeoutMs: 60_000, retryOnConnectivityFailure: true }, // LojaPedidoRepository::updateComprovante overwrites by pedido id -- safe to retry
    );
    return result.data.pedido;
  },

  async adminPedidos(filters?: { q?: string; status?: string; tipo_entrega?: string }): Promise<{
    pedidos: LojaPedido[];
    counts: Record<string, number>;
  }> {
    const { data } = await api.get('/loja/admin/pedidos', { params: filters });
    return data.data;
  },

  async adminPedido(id: number): Promise<LojaPedido> {
    const { data } = await api.get('/loja/admin/pedido', { params: { id } });
    return data.data.pedido;
  },

  async adminConfig(): Promise<LojaConfig> {
    const { data } = await api.get('/loja/admin/config');
    return data.data.config;
  },

  async atualizarConfig(payload: { enabled: boolean; disabled_reason?: string }): Promise<LojaConfig> {
    const form = new FormData();
    form.append('enabled', payload.enabled ? '1' : '0');
    form.append('disabled_reason', payload.disabled_reason?.trim() ?? '');
    const { data } = await api.post('/loja/admin/config', form);
    return data.data.config;
  },

  async atualizarPedido(id: number, payload: { status: string; observacoes_admin?: string }): Promise<LojaPedido> {
    const form = new FormData();
    form.append('status', payload.status);
    form.append('observacoes_admin', payload.observacoes_admin ?? '');
    const { data } = await api.post(`/loja/admin/pedido?id=${id}`, form);
    return data.data.pedido;
  },

  async adminProdutos(filters?: { q?: string; tamanho?: string; status?: string }): Promise<{
    produtos: LojaProduto[];
    tamanhos: string[];
  }> {
    const { data } = await api.get('/loja/admin/produtos', { params: filters });
    return data.data;
  },

  async criarProduto(payload: {
    nome: string;
    tipo: string;
    tamanho?: string;
    ean?: string;
    quantidade: number;
    preco?: string;
    fotoUri?: string;
    fotoNome?: string;
    fotoMimeType?: string;
  }): Promise<LojaProduto | null> {
    const form = this.buildProdutoForm(payload);
    const { data } = await api.post('/loja/admin/produtos', form);
    return data.data.produto;
  },

  async atualizarProduto(id: number, payload: {
    nome: string;
    tipo: string;
    tamanho?: string;
    ean?: string;
    quantidade: number;
    preco?: string;
    fotoUri?: string;
    fotoNome?: string;
    fotoMimeType?: string;
    removerFoto?: boolean;
  }): Promise<LojaProduto | null> {
    const form = this.buildProdutoForm(payload);
    if (payload.removerFoto) {
      form.append('remover_foto', '1');
    }
    const { data } = await api.post(`/loja/admin/produto?id=${id}`, form);
    return data.data.produto;
  },

  async toggleProduto(id: number): Promise<LojaProduto | null> {
    const form = new FormData();
    form.append('acao', 'toggle');
    const { data } = await api.post(`/loja/admin/produto?id=${id}`, form);
    return data.data.produto;
  },

  async removerProduto(id: number): Promise<void> {
    const form = new FormData();
    form.append('acao', 'delete');
    await api.post(`/loja/admin/produto?id=${id}`, form);
  },

  buildProdutoForm(payload: {
    nome: string;
    tipo: string;
    tamanho?: string;
    ean?: string;
    quantidade: number;
    preco?: string;
    fotoUri?: string;
    fotoNome?: string;
    fotoMimeType?: string;
  }): FormData {
    const form = new FormData();
    form.append('nome', payload.nome);
    form.append('tipo', payload.tipo);
    form.append('tamanho', payload.tamanho ?? '');
    form.append('ean', payload.ean ?? '');
    form.append('quantidade', String(payload.quantidade));
    form.append('preco', payload.preco ?? '');

    if (payload.fotoUri && payload.fotoNome && payload.fotoMimeType) {
      form.append('foto', createFilePart({
        uri: payload.fotoUri,
        name: payload.fotoNome,
        type: payload.fotoMimeType,
      }) as any);
    }

    return form;
  },
};
