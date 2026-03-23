# LGND Squad App — Plano de Execução

Contexto: app mobile React Native para iOS e Android do LGND Squad (FIRE — Força Imediata de Resgate Espiritual).
Backend: `../lgnd-squad` (PHP 8.2 + MySQL).

---

## Status geral

- [ ] Fase 1 — Fundação do backend API (PHP)
- [ ] Fase 2 — Auth endpoints (PHP)
- [ ] Fase 3 — Endpoints de checkin e portaria (PHP)
- [ ] Fase 4 — Scaffold do app React Native
- [ ] Fase 5 — Telas do MVP integradas
- [ ] Fase 6 — Validação e edge cases

---

## Fase 1 — Fundação do backend API

**Objetivo:** Preparar o PHP para expor APIs consumíveis por mobile sem quebrar nada existente.

- [ ] Adicionar `firebase/php-jwt` ao `composer.json` do lgnd-squad
- [ ] Criar migration `sql/updates_api_tokens.sql` com tabela `user_tokens`
- [ ] Criar `config/cors.php` com headers CORS
- [ ] Adicionar helper `json_response()` em `config/config.php`
- [ ] Criar `src/Middleware/JwtMiddleware.php`
- [ ] Registrar grupo de rotas `/api/v1/*` no `index.php`

**Resultado esperado:** infraestrutura de API funcional com JWT.

---

## Fase 2 — Auth endpoints

**Objetivo:** Login, refresh, logout e dados do usuário via JWT.

- [ ] Criar `src/Api/AuthApiController.php`
  - `POST /api/v1/auth/login` → retorna `access_token` + `refresh_token`
  - `POST /api/v1/auth/refresh` → retorna novo `access_token`
  - `POST /api/v1/auth/logout` → revoga `refresh_token`
  - `POST /api/v1/auth/forgot` → gera código de reset
  - `POST /api/v1/auth/reset` → aplica novo password
- [ ] Criar `src/Api/MeApiController.php`
  - `GET /api/v1/me` → dados do usuário logado
  - `GET /api/v1/me/qrcode` → QR code do voluntário
  - `GET /api/v1/me/alocacoes` → missões alocadas
- [ ] Adicionar métodos `createToken()`, `revokeToken()`, `findByRefreshToken()` em `UserRepository.php`

**Resultado esperado:** app consegue autenticar e buscar perfil.

---

## Fase 3 — Endpoints de checkin e portaria

**Objetivo:** Migrar funções inline de `index.php` para controllers versionados.

- [ ] Criar `src/Api/EventoApiController.php`
  - `GET /api/v1/eventos` → eventos ativos
  - `GET /api/v1/eventos/ativo` → evento ativo do usuário logado
- [ ] Criar `src/Api/CheckinApiController.php`
  - `GET /api/v1/checkin/estado` → estado atual (IN/OUT)
  - `POST /api/v1/checkin` → self-checkin (IN ou OUT)
- [ ] Criar `src/Api/PortariaApiController.php`
  - `POST /api/v1/portaria/lookup` → lookup por QR code
  - `POST /api/v1/portaria/lookup-manual` → lookup por CPF/número legendário
  - `POST /api/v1/portaria/checkin` → checkin feito pela portaria

**Nota:** funções inline antigas em `index.php` passam a chamar os novos controllers internamente — portaria web continua funcionando.

**Resultado esperado:** todos os endpoints do MVP disponíveis.

---

## Fase 4 — Scaffold do app React Native

**Objetivo:** base do projeto, navegação, tema, serviço HTTP.

### Stack
- Expo (bare workflow) — câmera + QR scanner sem eject manual
- React Navigation 6 (Stack + Tab)
- Zustand — state global (auth, evento ativo)
- Axios — HTTP com interceptors JWT
- TanStack Query v5 — cache de server state
- Expo SecureStore — armazenamento seguro de tokens
- React Hook Form + Zod — formulários e validação
- react-native-qrcode-svg — exibir QR do voluntário
- expo-barcode-scanner — escanear QR na portaria
- @expo/vector-icons — ícones operacionais

### Estrutura de pastas
```
src/
├── navigation/
│   ├── RootNavigator.tsx        ← raiz: Auth | App
│   ├── AuthNavigator.tsx        ← Login, EsqueciSenha
│   └── AppNavigator.tsx         ← TabNavigator por role
├── screens/
│   ├── auth/
│   │   ├── LoginScreen.tsx
│   │   └── ForgotPasswordScreen.tsx
│   ├── voluntario/
│   │   ├── HomeScreen.tsx       ← credencial + estado checkin
│   │   ├── CheckinScreen.tsx
│   │   ├── MissoesScreen.tsx
│   │   └── PerfilScreen.tsx
│   └── portaria/
│       ├── ScanScreen.tsx       ← câmera QR
│       ├── ManualScreen.tsx     ← busca por CPF
│       └── DashboardScreen.tsx
├── components/
│   ├── ui/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx            ← status operacional (IN/OUT/STANDBY)
│   │   └── StatusDot.tsx
│   ├── checkin/
│   │   └── CheckinCard.tsx
│   └── mission/
│       └── MissionCard.tsx
├── services/
│   ├── api.ts                   ← Axios instance + interceptors
│   ├── auth.service.ts
│   ├── checkin.service.ts
│   ├── evento.service.ts
│   └── me.service.ts
├── store/
│   ├── auth.store.ts            ← user, tokens, role
│   └── evento.store.ts          ← evento ativo
├── hooks/
│   ├── useCheckinStatus.ts
│   └── useEventoAtivo.ts
├── theme/
│   ├── colors.ts                ← paleta FIRE (dark-first, vermelho/azul escuro)
│   ├── typography.ts
│   └── spacing.ts
└── utils/
    ├── formatters.ts            ← CPF mask, datas, duração
    └── validators.ts            ← Zod schemas
```

### Tarefas
- [ ] `npx create-expo-app lgnd-squad-app --template bare-minimum`
- [ ] Configurar TypeScript (`tsconfig.json`)
- [ ] Instalar dependências de navegação, estado, HTTP
- [ ] Criar `src/theme/` com paleta FIRE
- [ ] Criar `src/navigation/RootNavigator.tsx`
- [ ] Criar `src/services/api.ts` com Axios + refresh interceptor
- [ ] Criar `src/store/auth.store.ts` com Zustand

**Resultado esperado:** app abre com splash, navega entre Auth e App, sem telas reais.

---

## Fase 5 — Telas do MVP

**Ordem de implementação:**

1. [ ] `LoginScreen` + `AuthNavigator`
2. [ ] `HomeScreen` — credencial digital (QR) + estado de checkin
3. [ ] `CheckinScreen` — self-service entrada/saída
4. [ ] `MissoesScreen` — equipe, turno, evento
5. [ ] `ScanScreen` — portaria, câmera QR
6. [ ] `ManualScreen` — portaria, busca por CPF

**Resultado esperado:** MVP funcional end-to-end.

---

## Fase 6 — Validação e edge cases

- [ ] Estado offline / sem rede
- [ ] Token expirado durante uso
- [ ] GPS negado pelo usuário
- [ ] Permissão de câmera negada
- [ ] Evento sem alocação ativa
- [ ] Teste em dispositivo físico iOS
- [ ] Teste em dispositivo físico Android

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

## Endpoints do MVP (referência rápida)

```
POST  /api/v1/auth/login
POST  /api/v1/auth/refresh
POST  /api/v1/auth/logout
POST  /api/v1/auth/forgot
POST  /api/v1/auth/reset

GET   /api/v1/me
GET   /api/v1/me/qrcode
GET   /api/v1/me/alocacoes

GET   /api/v1/eventos
GET   /api/v1/eventos/ativo

GET   /api/v1/checkin/estado
POST  /api/v1/checkin

POST  /api/v1/portaria/lookup
POST  /api/v1/portaria/lookup-manual
POST  /api/v1/portaria/checkin
```
