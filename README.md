<div align="center">

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:14532D,50:B91C1C,100:D4AF37&height=220&section=header&text=Amigo%20Secreto&fontSize=48&fontColor=FFFFFF&fontAlignY=38&desc=A%20surpresa%20come%C3%A7a%20com%20um%20sorteio!&descAlignY=60&descSize=18" alt="Amigo Secreto" />

# 🎁 Amigo Secreto

**Organize, sorteie e compartilhe a surpresa pelo WhatsApp.**

Uma plataforma web para organizar sorteios de Amigo Secreto de forma simples, prática e sem necessidade de cadastro ou login.

[![Acessar plataforma](https://img.shields.io/badge/Acessar%20plataforma-B91C1C?style=for-the-badge&logo=vercel&logoColor=white)](https://amigo-secreto-eight-lyart-49.vercel.app/)

![Nuxt](https://img.shields.io/badge/Nuxt_4-00DC82?style=flat-square&logo=nuxt&logoColor=white)
![Vue](https://img.shields.io/badge/Vue_3-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

[Sobre](#-sobre-o-projeto) • [Funcionalidades](#-funcionalidades) • [Tecnologias](#-tecnologias) • [Arquitetura](#-arquitetura) • [Instalação](#-execução-local)

</div>

## 📖 Sobre o projeto

O Amigo Secreto nasceu da proposta de simplificar a organização de sorteios entre amigos, familiares e colegas, eliminando a necessidade de encontros presenciais, papéis e cadastros em plataformas tradicionais.

A aplicação permite criar eventos personalizados, cadastrar participantes, definir restrições e realizar sorteios individuais. Os resultados são compartilhados por links exclusivos via WhatsApp, preservando a surpresa até o momento da revelação.

Além da experiência do usuário, o projeto explora desafios de desenvolvimento Full Stack, integridade de dados, algoritmos de sorteio, segurança e integração com serviços externos.

## ✨ Funcionalidades

| Funcionalidade | Descrição |
| --- | --- |
| 🎄 Eventos personalizados | Nome, tema, data, local, mensagem e faixa de valor dos presentes. |
| 👥 Participantes | Cadastro de nomes e telefones, com prevenção de duplicidades. |
| 🚫 Restrições | Configuração de combinações que não podem ocorrer no sorteio. |
| 🔀 Sorteio | Distribuição individual, sem autorreferência ou destinatários repetidos. |
| 🔗 Gerenciamento | Acesso ao evento por link privado, sem login tradicional. |
| 🎁 Revelação | Resultado individual por link exclusivo. |
| 💬 WhatsApp | Compartilhamento manual de mensagens por links oficiais `wa.me`. |
| 📱 Responsividade | Interface adaptada a computadores e dispositivos móveis. |
| 🗓️ Retenção | Expiração dos eventos e configuração de limpeza periódica. |

## 🎲 Como funciona

1. Crie um evento de Amigo Secreto.
2. Cadastre os participantes e seus números de WhatsApp, com autorização para contato.
3. Configure restrições, se necessário.
4. Realize o sorteio.
5. Compartilhe os links individuais pelo WhatsApp.
6. Cada participante acessa seu link para descobrir quem tirou.

### Regras do sorteio

- Mínimo de três participantes.
- Nenhum participante pode tirar a si mesmo.
- Cada participante sorteia exatamente uma pessoa.
- Cada participante é sorteado exatamente uma vez.
- As restrições cadastradas devem ser respeitadas.
- Combinações impossíveis devem ser rejeitadas.
- Um evento já sorteado não deve gerar novos resultados por reenvio ou repetição da mesma requisição.

A persistência do sorteio utiliza uma função PostgreSQL transacional, com bloqueio do registro do evento, validação das combinações e controle de idempotência. Constraints de unicidade e chaves estrangeiras reforçam a integridade dos resultados no banco de dados.

## 🛠 Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Framework | Nuxt 4 |
| Interface | Vue 3, Composition API, Tailwind CSS v4 |
| Linguagem | TypeScript (strict) |
| Backend | Nuxt Server / Nitro |
| Banco de dados | PostgreSQL, Supabase, Supabase JS |
| Validação | Zod |
| Animações | Motion for Vue, Canvas Confetti |
| Ícones | Lucide Vue |
| Qualidade | ESLint, TypeScript |
| Testes | Vitest, Playwright |
| Infraestrutura | Vercel, GitHub |
| Mensagens | WhatsApp via `wa.me`; Cloud API prevista na configuração |

## 🏗 Arquitetura

```mermaid
flowchart TD
    A[Usuário] --> B[Interface Nuxt / Vue]
    B --> C[API do servidor Nuxt]
    C --> D[Supabase / PostgreSQL]
    D --> E[Função transacional de sorteio]
    C --> F[Links individuais de revelação]
    F --> G[WhatsApp - envio manual]
    C -. Integração opcional .-> H[WhatsApp Business Cloud API]
```

### Estrutura do projeto

```text
amigo-secreto/
├── app/                     # Interface da aplicação
├── public/                  # Recursos públicos
├── server/                  # Backend e endpoints
├── shared/                  # Código compartilhado
├── supabase/
│   └── migrations/          # Schema e funções PostgreSQL
├── tests/                   # Testes automatizados
├── .env.example             # Modelo de configuração
├── nuxt.config.ts           # Configuração do Nuxt
├── package.json              # Dependências e scripts
├── playwright.config.ts     # Testes E2E
├── vitest.config.ts         # Testes unitários
└── vercel.json              # Configuração de deploy
```

### Modelo de dados

| Tabela | Responsabilidade |
| --- | --- |
| `events` | Informações e estado dos eventos |
| `participants` | Participantes, contatos e tokens de revelação |
| `draw_results` | Associações entre participantes e sorteados |
| `draw_restrictions` | Combinações proibidas |
| `message_logs` | Registro e acompanhamento de mensagens |

## 🔐 Segurança e privacidade

O projeto foi estruturado considerando a proteção dos dados pessoais e a confidencialidade dos sorteios:

- Row Level Security (RLS) nas tabelas do Supabase.
- Credenciais privilegiadas mantidas no backend.
- Tokens de gerenciamento e revelação armazenados como hashes, com suporte à criptografia de tokens de revelação.
- Restrições de integridade e unicidade no PostgreSQL.
- Controle transacional e idempotência do sorteio.
- Cabeçalhos de privacidade e prevenção de cache nas rotas privadas.
- Configuração de retenção de dados de 90 dias por padrão.
- Consentimento para recebimento de mensagens pelo WhatsApp.

Os links privados devem ser compartilhados somente com seus respectivos destinatários. A posse de um link pode conceder acesso ao evento ou ao resultado correspondente. Essas medidas não substituem uma auditoria de segurança ou uma avaliação de conformidade com a LGPD.

## 💬 Integração com WhatsApp

A aplicação prevê os seguintes modos de envio:

| Modo | Comportamento |
| --- | --- |
| `manual` | Compartilhamento por `wa.me`, com confirmação de envio pelo organizador. |
| `cloud` | Integração com a API oficial da Meta, mediante configuração e aprovação aplicáveis. |
| `auto` | Seleção automática do provedor conforme as credenciais disponíveis. |
| `mock` | Simulação para desenvolvimento e testes. |

**A versão publicada utiliza inicialmente o modo manual.** O envio automático depende da configuração da WhatsApp Business Cloud API, dos templates exigidos e das permissões da Meta, podendo envolver custos.

## 🚀 Execução local

### Pré-requisitos

- Node.js compatível com o Nuxt 4.
- npm.
- Git.
- Projeto no Supabase.

### Instalação

```bash
git clone https://github.com/fernandalarocca/amigo-secreto.git
cd amigo-secreto
npm ci
```

Caso o repositório esteja privado, será necessário possuir permissão de acesso.

Crie o arquivo `.env` a partir de `.env.example`. No PowerShell:

```powershell
Copy-Item .env.example .env
```

No Linux ou macOS:

```bash
cp .env.example .env
```

### Variáveis de ambiente

```env
NUXT_PUBLIC_APP_URL=http://localhost:3000
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
TOKEN_PEPPER=
APP_ENCRYPTION_KEY=
WHATSAPP_PROVIDER=manual
MAX_PARTICIPANTS_PER_EVENT=200
EVENT_RETENTION_DAYS=90
CRON_SECRET=
```

Gere três segredos independentes para `TOKEN_PEPPER`, `APP_ENCRYPTION_KEY` e `CRON_SECRET`, executando o comando abaixo uma vez para cada variável:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Nunca versione o arquivo `.env` ou exponha as credenciais privadas no frontend. Consulte `.env.example` para as configurações opcionais do WhatsApp.

### Banco de dados

1. Crie um projeto no Supabase.
2. Acesse o SQL Editor.
3. Execute a migration `supabase/migrations/202612170001_initial_schema.sql`.
4. Confira as tabelas, as permissões do backend e o RLS.
5. Configure a URL e a chave secreta no `.env`.

### Iniciar a aplicação

```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

## 🧪 Testes e qualidade

| Comando | Finalidade |
| --- | --- |
| `npm run lint` | Análise estática com ESLint |
| `npm run typecheck` | Verificação de tipos |
| `npm run test` | Testes com Vitest |
| `npm run test:watch` | Testes em modo contínuo |
| `npm run test:e2e` | Testes de ponta a ponta com Playwright |
| `npm run build` | Build de produção |
| `npm run preview` | Visualização do build |

Para executar os testes E2E, instale os navegadores do Playwright quando necessário:

```bash
npx playwright install
```

Utilize um banco de testes separado e dados fictícios. Não envie mensagens para números aleatórios.

## ☁️ Deploy

A aplicação está publicada na Vercel e utiliza o Supabase como banco de dados.

Para publicar uma instância própria:

1. Importe o repositório na Vercel.
2. Selecione o framework Nuxt.js.
3. Configure as variáveis de ambiente.
4. Utilize `npm run build` para o build de produção.
5. Configure `NUXT_PUBLIC_APP_URL` com o domínio definitivo.
6. Realize um novo deploy após alterações nas variáveis.

O arquivo `vercel.json` também prevê uma tarefa diária de limpeza de eventos expirados, cuja execução deve ser monitorada no ambiente de produção.

## 📌 Próximas melhorias

- [ ] Habilitar o envio automático em produção pela WhatsApp Business Cloud API.
- [ ] Validar templates e acompanhamento de entrega das mensagens.
- [ ] Ampliar a cobertura de testes e a revisão de segurança.
- [ ] Adicionar capturas de tela e demonstrações ao repositório.

## 👩‍💻 Autoria

**Fernanda Larocca** — Desenvolvimento de Software

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/fernandalarocca)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/fernanda-larocca/)
[![Portfólio](https://img.shields.io/badge/Portf%C3%B3lio-7C3AED?style=for-the-badge&logo=vercel&logoColor=white)](https://portfolio-nu-steel-35.vercel.app/)

<div align="center">

**🎁 Mais surpresas, menos complicações.**

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:14532D,50:B91C1C,100:D4AF37&height=110&section=footer" alt="Rodapé decorativo" />

</div>
