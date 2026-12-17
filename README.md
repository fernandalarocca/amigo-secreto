# Amigo Secreto

Aplicação web completa, responsiva, segura e gratuita para organização e realização de sorteios de **Amigo Secreto**, sem necessidade de cadastro, autenticação ou login, com envio individual dos resultados pelo **WhatsApp**.

---

## Funcionalidades

- **Landing page informativa e responsiva**: apresentação das 4 etapas, benefícios, perguntas frequentes (FAQ) e transparência sobre privacidade (LGPD).
- **Wizard em 4 etapas (`/criar`)**:
  1. **Evento**: nome, organizador, data, horário, local, faixa de valor do presente, tema (Natal, Família, Amigos, Empresa, Escola, Ano Novo ou Personalizado) e mensagem personalizada.
  2. **Participantes**: cadastro individual ou em lote, edição/remoção, formatação automática para números brasileiros, seleção de código internacional, validação E.164, bloqueio de telefones duplicados, alerta de nomes repetidos, inclusão do organizador e confirmação de consentimento LGPD.
  3. **Restrições**: regras individuais ou recíprocas com validação matemática em tempo real para impedir combinações impossíveis antes do sorteio.
  4. **Revisão e sorteio**: resumo completo e confirmação explícita do organizador.
- **Algoritmo criptográfico no servidor**: modelado como emparelhamento perfeito em grafo bipartido (Hopcroft-Karp + caminho aumentante + `crypto.randomInt`), garantindo que todos tirem e sejam tirados exatamente uma vez, respeitando todas as restrições e sem risco de loops infinitos.
- **Painel do organizador sem login (`/gerenciar/[token]`)**: protegido por token de 256 bits armazenado como hash SHA-256 com pepper; acompanha status de envio/entrega/leitura, permite editar dados antes do sorteio, reenviar mensagens com falha, copiar links individuais de revelação, cancelar ou excluir permanentemente o evento. Os pares sorteados nunca são expostos ao organizador.
- **Página individual confidencial (`/revelar/[token]`)**: caixa de presente animada, confetes na abertura e exibição exclusiva do amigo secreto sorteado + detalhes do evento.
- **Integração oficial com WhatsApp Business Cloud API + modo manual `wa.me`**: envio oficial via templates aprovados pela Meta, webhooks com verificação HMAC-SHA256 e fallback manual transparente via `wa.me` (sem expor o nome sorteado) quando credenciais da Meta não estiverem configuradas.

---

## Tecnologias Utilizadas

- **Nuxt 4** & **Vue 3** (Composition API)
- **TypeScript** (`strict: true`)
- **Tailwind CSS v4**
- **Lucide Icons** (`lucide-vue-next`)
- **Motion for Vue** (`motion-v`) + `canvas-confetti`
- **Supabase & PostgreSQL** (tabelas relacionais, constraints, RLS e função RPC transacional)
- **WhatsApp Business Cloud API (Meta)**
- **Zod** (validação frontend/backend)
- **Vitest** (testes unitários e de integração)
- **Playwright** (testes ponta a ponta E2E)
- **ESLint** (`@nuxt/eslint`)
- **Vercel** (hospedagem e cron de retenção LGPD)

---

## Arquitetura da Aplicação

```text
[ Navegador (Nuxt 4 / Vue 3 / Tailwind v4) ]
          │
          ▼ HTTPS + Headers de Segurança (no-referrer, noindex)
[ Nitro Server Routes (/api/*) ]
   ├── Validação Zod + Sanitização + Rate Limiting por IP
   ├── Algoritmo de Emparelhamento Perfeito (crypto.randomInt + Hopcroft-Karp)
   ├── Camada de Mensageria (WhatsApp Cloud API | Manual wa.me | Mock dev/test)
   └── Repositório Server-Side (Service Role Key isolada no backend)
          │
          ▼
[ Supabase / PostgreSQL (RLS habilitado sem acesso público) ]
   ├── events, participants, draw_results, draw_restrictions, message_logs
   └── RPC execute_secret_santa_draw (Lock FOR UPDATE + Idempotência)
```

---

## Estrutura de Pastas

```text
amigo-secreto/
├── app/
│   ├── assets/css/main.css          # Tokens Tailwind v4 e prefers-reduced-motion
│   ├── components/
│   │   ├── ui/                      # Navbar, Footer, Toast, Modal, Stepper, GiftIllustration
│   │   └── wizard/                  # Etapas 1 a 4 da criação do evento
│   ├── composables/                 # useToast, useConfetti, useReducedMotion
│   ├── pages/
│   │   ├── index.vue                # Landing page
│   │   ├── criar.vue                # Wizard de criação e sorteio
│   │   ├── sorteio-concluido/[token].vue
│   │   ├── gerenciar/[token].vue    # Painel do organizador sem login
│   │   ├── revelar/[token].vue      # Página individual de revelação
│   │   ├── privacidade.vue          # Política de Privacidade (LGPD)
│   │   └── termos.vue               # Termos de Uso
│   ├── app.vue
│   └── error.vue
├── server/
│   ├── api/                         # Endpoints REST e webhooks
│   ├── services/                    # Regras de negócio e orquestração
│   ├── utils/                       # Algoritmo, criptografia, rate-limit, repositório
│   └── whatsapp/                    # Cloud API, modo manual wa.me, mock e fila
├── shared/
│   ├── schemas/                     # Schemas Zod compartilhados
│   ├── types/                       # Interfaces e tipos de domínio
│   └── utils/                       # Formatação e normalização E.164
├── supabase/migrations/             # Migrations SQL + RLS + RPC atômica
├── tests/
│   ├── unit/                        # Testes de algoritmo, telefones e Zod
│   ├── integration/                 # Testes de ciclo de vida, concorrência e falhas
│   └── e2e/                         # Testes Playwright ponta a ponta
├── .env.example
├── nuxt.config.ts
├── playwright.config.ts
├── vercel.json
└── vitest.config.ts
```

---

## Instalação Local

1. **Pré-requisitos**: Node.js `>= 22.21` (recomendado Node 22 LTS ou 24 LTS) e npm 10+.
2. **Instalar dependências**:
   ```bash
   npm install
   ```
3. **Configurar variáveis de ambiente**:
   ```bash
   cp .env.example .env
   ```
   Preencha as variáveis conforme as seções abaixo.
4. **Iniciar servidor de desenvolvimento**:
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:3000`.

---

## Configuração das Variáveis de Ambiente

Consulte `.env.example` para a lista completa:

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NUXT_PUBLIC_APP_URL` | Sim (prod) | URL pública da aplicação (ex.: `https://seu-amigo-secreto.vercel.app`) |
| `SUPABASE_URL` | Sim | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Chave `service_role` (exclusiva do backend) |
| `TOKEN_PEPPER` | Sim (prod) | Segredo aleatório de 64 chars hex para hash dos tokens |
| `APP_ENCRYPTION_KEY` | Sim (prod) | Chave AES-256 de 64 chars hex |
| `WHATSAPP_PROVIDER` | Não | `auto` (padrão), `cloud`, `manual` ou `mock` (proibido em produção) |
| `WHATSAPP_ACCESS_TOKEN` | Opcional | Token permanente da Meta WhatsApp Business Cloud API |
| `WHATSAPP_PHONE_NUMBER_ID` | Opcional | ID do número remetente na Meta |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | Opcional | ID da conta WhatsApp Business |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Opcional | Token secreto para validação inicial do webhook |
| `WHATSAPP_APP_SECRET` | Opcional | App Secret da Meta para validar assinatura `X-Hub-Signature-256` |
| `WHATSAPP_TEMPLATE_NAME` | Opcional | Nome do template aprovado (padrão: `amigo_secreto_resultado`) |
| `MAX_PARTICIPANTS_PER_EVENT` | Não | Limite operacional por evento (padrão: `200`) |
| `EVENT_RETENTION_DAYS` | Não | Dias de retenção LGPD antes da expiração (padrão: `90`) |
| `CRON_SECRET` | Sim (prod) | Token Bearer para proteger `/api/cron/cleanup` |

> **Observação:** Sem `WHATSAPP_ACCESS_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`, a aplicação ativa automaticamente o **modo manual oficial via `wa.me`**, onde o organizador dispara o link individual sem expor o nome sorteado na prévia e confirma cada envio manualmente.

---

## Configuração do Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. Execute a migration `supabase/migrations/202612170001_initial_schema.sql` no **SQL Editor** do Supabase (ou via Supabase CLI `supabase db push`).
3. A migration cria:
   - Tabelas `events`, `participants`, `draw_results`, `draw_restrictions` e `message_logs`;
   - Constraints de unicidade (`(event_id, phone)`, `(event_id, participant_id)`, `(event_id, drawn_participant_id)`), proibição de auto-sorteio (`participant_id <> drawn_participant_id`) e exclusão em cascata;
   - **Row Level Security (RLS)** habilitado em todas as tabelas com revogação total de acesso para `anon` e `authenticated` — todo acesso é controlado exclusivamente pelo backend;
   - Função RPC `execute_secret_santa_draw` com trava `SELECT ... FOR UPDATE` e idempotência.
4. Copie `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` para o seu `.env`.

---

## Configuração da WhatsApp Business Cloud API

1. Acesse o [Meta for Developers](https://developers.facebook.com/) e crie um app do tipo **Business**.
2. Adicione o produto **WhatsApp** e vincule sua **WhatsApp Business Account (WABA)** e número de telefone verificado.
3. Gere um **System User Access Token** permanente com permissão `whatsapp_business_messaging`.
4. Preencha `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID` e `WHATSAPP_APP_SECRET`.

### Configuração do Template de Mensagem na Meta

Crie no **Gerenciador do WhatsApp (Meta)** um template na categoria **Utility** (`pt_BR`) chamado `amigo_secreto_resultado` com 4 variáveis posicionais no corpo:

```text
🎁 *Você tem um Amigo Secreto!*

Olá, {{1}}!

O sorteio do evento *{{2}}* foi realizado! Acesse seu link exclusivo e confidencial para descobrir quem você tirou:
{{3}}

Detalhes do evento: {{4}}

Guarde esse segredo até o dia da revelação! 🎄
```

- `{{1}}`: Nome do participante
- `{{2}}`: Nome do evento
- `{{3}}`: Link individual confidencial (`/revelar/...`)
- `{{4}}`: Resumo dos campos opcionais preenchidos (data, local, valor e recado)

### Configuração dos Webhooks

1. No painel da Meta em **WhatsApp > Configuração > Webhook**, informe:
   - **URL de retorno**: `https://seu-dominio.com/api/webhooks/whatsapp`
   - **Token de verificação**: mesmo valor de `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
2. Assine o campo **`messages`** para receber atualizações de status (`sent`, `delivered`, `read`, `failed`).
3. Todas as requisições `POST` recebidas são validadas via assinatura HMAC-SHA256 (`X-Hub-Signature-256`) usando `WHATSAPP_APP_SECRET` e tratadas de forma idempotente.

---

## Execução dos Testes

- **Testes unitários e de integração (Vitest)**:
  ```bash
  npm run test
  ```
- **Typecheck (TypeScript strict)**:
  ```bash
  npm run typecheck
  ```
- **Lint (ESLint)**:
  ```bash
  npm run lint
  ```
- **Testes ponta a ponta E2E (Playwright)**:
  ```bash
  npx playwright install chromium
  npm run test:e2e
  ```

---

## Deploy na Vercel

1. Conecte o repositório na [Vercel](https://vercel.com/).
2. Configure todas as variáveis de ambiente listadas em `.env.example` nas configurações do projeto (nunca exponha `SUPABASE_SERVICE_ROLE_KEY` ou `WHATSAPP_ACCESS_TOKEN` com prefixo `NUXT_PUBLIC_`).
3. O arquivo `vercel.json` já define headers de segurança (`Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` nas rotas com tokens) e o cron diário `/api/cron/cleanup` para expiração automática conforme a LGPD.
4. Execute o deploy (`vercel --prod` ou via integração Git).

---

## Limitações Conhecidas

- O rate limiting padrão utiliza armazenamento em memória por instância; em ambientes serverless com alta escala concorrente, recomenda-se acoplar um backend distribuído (ex.: Upstash Redis) para contagem global entre réplicas.
- A fila de envio atual processa o lote na requisição de sorteio/reenvio com controle de concorrência e retentativas; para eventos muito acima de 200 participantes dentro dos timeouts serverless da Vercel, recomenda-se acionar um worker assíncrono dedicado.
- No modo manual (`wa.me`), a confirmação de envio depende da ação do organizador após abrir o WhatsApp.

---

## Possíveis Melhorias Futuras

- Lista de desejos / sugestões de presente opcionais informadas por cada participante no link de revelação.
- Fila persistente baseada em Supabase Queues / Upstash QStash para eventos corporativos com milhares de participantes.
- Notificações de lembrete automáticas próximas à data da revelação.
