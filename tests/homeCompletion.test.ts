import test from 'node:test';
import assert from 'node:assert/strict';

import type { AuthUser } from '../src/store/auth.store';
import { getPendingCompletionItems } from '../src/utils/homeCompletion';

function makeLegendario(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 1,
    nome: 'Ana Lima',
    cpf: '12345678900',
    role: 'legendario',
    roles: ['legendario'],
    tipo_pessoa: 'legendario',
    numero_legendario: '777',
    telefone: '41999990000',
    foto: '',
    profissao: 'Enfermeira',
    email: 'ana@example.com',
    end_cep: '80000000',
    end_rua: 'Rua Teste',
    end_numero: '123',
    end_bairro: 'Centro',
    end_cidade: 'Curitiba',
    end_estado: 'PR',
    end_pais: 'Brasil',
    contato_emerg_nome: 'Bruno',
    contato_emerg_tel: '41988880000',
    contato_emerg_parentesco: 'Irmao',
    peso: '70',
    altura: '1.70',
    ativo: true,
    documentos_fire: [],
    ...overrides,
  };
}

test('getPendingCompletionItems returns empty list for a complete profile', () => {
  const pending = getPendingCompletionItems(makeLegendario());

  assert.deepEqual(pending, []);
});

test('getPendingCompletionItems returns actionable pending sections', () => {
  const pending = getPendingCompletionItems(makeLegendario({
    cpf: '',
    end_cep: '',
    contato_emerg_tel: '',
    documentos_fire: [
      {
        id: 10,
        evento_id: null,
        evento_nome: null,
        tipo: 'atestado_medico',
        status: 'pendente',
        arquivo_path: '',
        validade_ate: null,
        observacoes: '',
        validado_em: null,
        expirado: false,
        requer_envio: true,
      },
    ],
  }));

  assert.deepEqual(pending.map((item) => item.key), ['account', 'address', 'health', 'documents']);
  assert.equal(pending[0].summaryKey, 'home.basic_pending_legendario');
  assert.deepEqual(pending[3].summaryOptions, { count: 1 });
});
