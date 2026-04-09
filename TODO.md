# LGND Squad App — Plano de Execução

Contexto: app mobile React Native para iOS e Android do LGND Squad (FIRE — Força Imediata de Resgate Espiritual).
Backend: `../lgnd-squad` (PHP 8.2 + MySQL).

---

## Status geral

- [x] Fase 1 — Fundação do backend API (PHP)
- [x] Fase 2 — Auth endpoints (PHP)
- [x] Fase 3 — Endpoints de checkin e portaria (PHP)
- [x] Fase 4 — Scaffold do app React Native
- [x] Fase 5 — Telas do MVP integradas
- [ ] Fase 6 — Validação e edge cases

## Estado consolidado

- navegação principal já usa `src/screens/pessoas`
- app já aceita `role` e `roles` com `civil`, `legendario`, `voluntario`, `portaria`, `admin`, `admin_fire`, `fire`
- lookups da portaria já normalizam payload para `pessoa`
- acesso do app agora considera `roles[]` como fonte principal para liberar funcionalidades
- matriz de acesso do app já está centralizada em helpers no `auth.store`
- falha terminal de refresh agora limpa `SecureStore`, sessão Zustand e `eventoAtivo`
- `eventoAtivo` já foi centralizado em hook compartilhado e reaproveitado na área de pessoas e na portaria
- check-in, missões, status do evento e notificações já usam contexto operacional compartilhado
- mensagens reais da missão já alimentam badge em `Missões`
- mensagens reais do FIRE já alimentam badge na aba `FIRE`
- `MissoesScreen` e `FireScreen` já permitem marcar mensagens como lidas
- elegibilidade do check-in agora é resolvida em contexto compartilhado com motivo de bloqueio e aviso explícito
- perfil do participante já usa hook compartilhado com sincronização de `/me` para o store local

## Pendências atuais

- [ ] revisar telas e textos residuais que ainda tratam pessoas como `voluntario`
- [ ] revisar contratos menos usados da API para garantir que o app não dependa de payload legado além do fallback controlado em portaria
- [x] validar que o modo `portaria` continua exclusivo por `roles[]`, com acesso híbrido liberando a área de pessoas quando houver outros papéis operacionais
- [x] executar revisão estrutural do app com o mesmo rigor aplicado ao backend e consolidar o que ainda vale deste plano
- [x] corrigir resolução de `eventoAtivo` para civis sem `alocacoes`
- [ ] validar funcionalmente o caso reportado em campo:
  - botão de check-in aparece desabilitado para civis
  - confirmar se o app já passa a receber `eventoAtivo` e `checkinEstado` corretamente depois do ajuste no backend
  - confirmar a nova mensagem de bloqueio/aviso quando o estado não puder ser confirmado
  - validar em dispositivo e com base real de civis/legendários
- [ ] definir o fluxo de ingresso em missão para pessoas sem `alocacoes`
  - hoje o check-in cria presença operacional no evento, mas não cria alocação em equipe
  - `Minhas Missões` depende de `alocacoes` + `equipe_missoes`
  - decidir se o ingresso será por cadastro/admin, autoingresso no app ou ambos
  - modelo escolhido: híbrido
  - status atual: backend e app já permitem solicitar ingresso; falta validação funcional completa e eventuais ajustes de UX
- [ ] decidir se o fallback `data.data.voluntario` em `checkin.service.ts` pode ser removido ou se continua como compatibilidade temporária de API
- [ ] revisar nomes internos residuais e compatibilidades finais de nomenclatura
- [x] confirmar se `fire` e `admin_fire` devem continuar vendo a área de pessoas no app além da aba FIRE
  - decisão implementada: continuam com acesso híbrido à área de pessoas + aba FIRE
- [ ] definir cobertura mínima automatizada do app
  - hoje há validação por `tsc`, mas não há testes de navegação, store ou serviços
- [ ] validar funcionalmente notificações reais
  - mensagem da missão aparece em `Missões`, badge e estado lido
  - mensagem FIRE aparece na aba `FIRE`, badge e estado lido

## Revisão estrutural consolidada

### O que já está coerente

- `roles[]` é a fonte principal de acesso no app
- `isPortariaOnly` já evita bloquear usuários com papéis combinados
- a navegação principal já foi migrada para `src/screens/pessoas`
- a portaria já normaliza o payload para `pessoa`
- o perfil do usuário já resolve o rótulo visível a partir de `roles[]`

### O que ainda merece atenção

- `auth.store.ts` ainda mantém `voluntario` no tipo de role por compatibilidade com backend
- `checkin.service.ts` ainda aceita `data.data.voluntario` como fallback de payload
- a portaria já não envia campos residuais de `role` no payload de check-in
- a decisão de produto para navegação híbrida (`portaria` + outro papel) já está implementada, mas ainda precisa validação funcional
- o caso de check-in desabilitado para civis ainda precisa validação em base real após a correção do backend
- o app ainda não tem suíte automatizada para capturar regressões de role, fluxo de check-in e portaria

## Plano enxuto atualizado

1. Validar em dispositivo o fluxo de check-in de civis e legendários após a centralização de `eventoAtivo`
2. Validar em dispositivo o fluxo híbrido de ingresso em missão
3. Remover compatibilidades antigas de payload e naming interno que não forem mais necessárias
4. Introduzir cobertura mínima automatizada para serviços/store/navegação crítica
5. Revisar contratos menos usados da API e alinhar payloads finais

## Checklist funcional em aparelho

- [ ] login com `civil`
- [ ] login com `legendario`
- [ ] `Home` mostra credencial e QR
- [ ] `Checkin` mostra evento ativo
- [ ] `Checkin` habilita entrada para usuário `OUT`
- [ ] `Checkin` habilita saída para usuário `IN`
- [ ] `Checkin` exibe motivo explícito quando bloqueado
- [ ] `Missoes` diferencia corretamente:
  - sem evento ativo
  - com evento ativo e sem alocação
  - com alocação e tarefas de equipe
  - com solicitação de ingresso pendente/aprovada/rejeitada
- [ ] `Notificacoes` mostra alertas de evento e tarefas pendentes
- [ ] `Perfil` carrega dados atualizados de `/me`
- [ ] portaria QR registra entrada
- [ ] portaria manual registra saída

---

## Fase 1 — Fundação do backend API ✅

- [x] Adicionar `firebase/php-jwt` ao `composer.json` do lgnd-squad
- [x] Migration `sql/updates_api_tokens.sql` com tabela `user_tokens`
- [x] `config/cors.php` com headers CORS
- [x] Helper `json_response()` em `config/config.php`
- [x] `src/Middleware/JwtMiddleware.php`
- [x] Grupo de rotas `/api/v1/*` em `index.php`

---

## Fase 2 — Auth endpoints ✅

- [x] `src/Api/AuthApiController.php`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/refresh`
  - `POST /api/v1/auth/logout`
  - `POST /api/v1/auth/forgot`
  - `POST /api/v1/auth/reset`
- [x] `src/Api/MeApiController.php`
  - `GET /api/v1/me`
  - `GET /api/v1/me/qrcode`
  - `GET /api/v1/me/alocacoes`
  - `GET /api/v1/me/missoes` ← adicionado além do plano original
- [x] Métodos `createToken()`, `revokeToken()`, `findByRefreshToken()` em `UserRepository.php`

---

## Fase 3 — Endpoints de checkin e portaria ✅

- [x] `src/Api/EventoApiController.php`
  - `GET /api/v1/eventos`
  - `GET /api/v1/eventos/ativo` (inclui campo `fase`)
- [x] `src/Api/CheckinApiController.php`
  - `GET /api/v1/checkin/estado`
  - `POST /api/v1/checkin`
- [x] `src/Api/PortariaApiController.php`
  - `POST /api/v1/portaria/lookup`
  - `POST /api/v1/portaria/lookup-manual`
  - `POST /api/v1/portaria/checkin`

---

## Fase 4 — Scaffold do app React Native ✅

### Stack implementada
- Expo 52 (bare workflow)
- React Navigation 6 (Stack + Tab)
- Zustand — state global (auth, evento ativo com `fase`)
- Axios — HTTP com interceptors JWT + refresh automático
- TanStack Query v5 — cache de server state
- Expo SecureStore — tokens
- react-native-qrcode-svg — QR do voluntário
- expo-barcode-scanner — câmera portaria
- @expo/vector-icons

### Estrutura de pastas (estado atual)
```
src/
├── navigation/
│   ├── RootNavigator.tsx
│   ├── AuthNavigator.tsx
│   └── AppNavigator.tsx         ← tabs por role + badge de notificações
├── screens/
│   ├── auth/
│   │   ├── LoginScreen.tsx
│   │   └── ForgotPasswordScreen.tsx
│   ├── pessoas/
│   │   ├── HomeScreen.tsx       ← credencial QR + banner de fase do evento
│   │   ├── CheckinScreen.tsx    ← self-checkin, bloqueado se evento encerrado
│   │   ├── MissoesScreen.tsx    ← missões pessoais + missões da equipe
│   │   ├── NotificacoesScreen.tsx ← alertas de fase + missões ativas
│   │   └── PerfilScreen.tsx
│   ├── portaria/
│   │   ├── ScanScreen.tsx
│   │   └── ManualScreen.tsx
│   └── fire/
│       └── FireScreen.tsx
├── components/
│   └── ui/
│       ├── Button.tsx
│       ├── Card.tsx
│       ├── Input.tsx
│       ├── ScreenHeader.tsx
│       └── StatusBadge.tsx
├── services/
│   ├── api.ts
│   ├── auth.service.ts
│   ├── checkin.service.ts
│   ├── evento.service.ts
│   ├── fire.service.ts
│   └── me.service.ts            ← inclui Missao interface + missoes()
├── store/
│   ├── auth.store.ts
│   └── evento.store.ts          ← Evento com campo `fase`
└── theme/
    ├── colors.ts
    ├── typography.ts
    └── spacing.ts
```

---

## Fase 5 — Telas do MVP ✅

- [x] `LoginScreen` + `AuthNavigator`
- [x] `HomeScreen` — credencial digital (QR) + estado de checkin + banner de fase
- [x] `CheckinScreen` — self-service entrada/saída, desabilitado quando `fase = encerrado`
- [x] `MissoesScreen` — missões pessoais + seção "Tarefas da Equipe" (equipe_missoes)
- [x] `NotificacoesScreen` — alertas de fase + missões ativas com badge na tab
- [x] `PerfilScreen`
- [x] `ScanScreen` — portaria, câmera QR
- [x] `ManualScreen` — portaria, busca por CPF
- [x] `FireScreen` — exercício ativo FIRE

---

## Fase 6 — Validação e edge cases

- [ ] Estado offline / sem rede
- [ ] GPS negado pelo usuário
- [ ] Permissão de câmera negada
- [ ] Evento sem alocação ativa
- [ ] Teste em dispositivo físico iOS
- [ ] Teste em dispositivo físico Android
- [x] Token expirado durante uso (refresh interceptor em `api.ts`)

---

## Tema visual FIRE

Dark mode por padrão. Interface operacional, não corporativa.

```
Primário:    #C8102E  (vermelho FIRE — ação, missão)
Secundário:  #1A1A2E  (azul escuro — autoridade)
Acento:      #F5A623  (âmbar — alerta)
Fundo:       #0D0D1A  (preto profundo)
Surface:     #16213E  (cards)
Texto:       #FFFFFF / #A0AEC0
```

---

## Endpoints (referência rápida)

```
POST  /api/v1/auth/login
POST  /api/v1/auth/refresh
POST  /api/v1/auth/logout
POST  /api/v1/auth/forgot
POST  /api/v1/auth/reset

GET   /api/v1/me
GET   /api/v1/me/qrcode
GET   /api/v1/me/alocacoes
GET   /api/v1/me/missoes

GET   /api/v1/eventos
GET   /api/v1/eventos/ativo

GET   /api/v1/checkin/estado
POST  /api/v1/checkin

POST  /api/v1/portaria/lookup
POST  /api/v1/portaria/lookup-manual
POST  /api/v1/portaria/checkin

GET   /api/v1/public/eventos
POST  /api/v1/public/cadastro-civil
```

---

## Atualizacao 2026-04-08

### Entregue

- [x] fluxo de cadastro pelo app para:
  - [x] civil legendario
  - [x] civil nao legendario
- [x] telas de cadastro dentro do `AuthNavigator`
- [x] listagem de eventos ativos publica para onboarding
- [x] login automatico apos cadastro concluido

### Pendencias validas

- [ ] validar em aparelho o onboarding completo:
  - cadastro
  - login automatico
  - check-in
  - missoes
- [ ] decidir se o app vai capturar tambem no onboarding:
  - uploads
  - documento secundario
  - campos complementares de perfil
