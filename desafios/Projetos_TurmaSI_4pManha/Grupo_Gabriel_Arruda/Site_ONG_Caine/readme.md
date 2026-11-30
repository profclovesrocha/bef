# Website acadêmico da ONG CAINE

## Equipe e mentoria

**Disciplina:** Framework Back-end · Sistemas de Informação, 4º período (manhã)

**Mentor / professor:** [Cloves Rocha](https://github.com/profclovesrocha)

**Equipe:** [Alexandre Costa Mafra II](https://github.com/rebecc11), [Arthur Moraes de Souza](https://github.com/moraesarthur933-dev), [Gabriel Arruda Caricchio](https://github.com/GabrielCaricchio), [Jonathan Freitas de Campos](https://github.com/jonapro23), [Kauã Vinicius Correia](https://github.com/kauavcorreia), [Marcos Matheus Gomes Nerys](https://github.com/marcosmatheus1828-dotcom) e [João Marcos Rodrigues de Melo](https://github.com/joaomarcosrodriguesdemelo38-coder).

![Python 3.14](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)
![Pydantic v2](https://img.shields.io/badge/Pydantic-v2-E92063?logo=pydantic&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-async-D71F00?logo=sqlalchemy&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-testes-6E9F18?logo=vitest&logoColor=white)
![Pytest](https://img.shields.io/badge/pytest-testes-0A9EDC?logo=pytest&logoColor=white)
![Stripe Pix](https://img.shields.io/badge/Stripe-Pix-635BFF?logo=stripe&logoColor=white)
![Apache License 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)

Projeto acadêmico da disciplina de **Framework Back-end** do curso de Sistemas de Informação. O repositório reúne um website institucional de demonstração e uma API para exercitar a integração entre interface, serviços HTTP, persistência e provedores de pagamento.

> Este projeto não é uma declaração de que o sistema seja operado pela ONG CAINE. O conteúdo institucional faz parte do protótipo acadêmico; consulte os canais públicos da organização para informações atualizadas.

Perfil público usado como referência: [Instagram da ONG CAINE](https://www.instagram.com/ongcaine/).

## Arquitetura

### Front-end

`front/` contém a interface React 19, compilada pelo Vite. A navegação usa rotas hash (`#/sobre-nos`, `#/projetos`, `#/transparencia`, `#/como-ajudar`, `#/contato` e `#/equipe`). O diagrama mostra os módulos da interface e as duas opções de encaminhamento das chamadas à API.

```mermaid
flowchart LR
    pessoa["Pessoa usuária"] --> entrada["main.jsx<br/>inicia a aplicação React"]
    entrada --> app["App.jsx + useHashRoute<br/>seleciona a página pela rota hash"]
    app --> shell["Header e Footer<br/>navegação e elementos compartilhados"]
    app --> paginas["pages/<br/>conteúdo de cada rota"]
    paginas --> componentes["components/<br/>formulários, Pix e cartões"]
    paginas --> servico["services/api.js<br/>chamadas HTTP /api/v1"]
    servico -->|desenvolvimento| vite["Vite<br/>proxy /api"]
    servico -->|Docker Compose| nginx["Nginx<br/>arquivos estáticos e proxy /api"]
    vite --> api["FastAPI"]
    nginx --> api
```

| Parte do front-end | Responsabilidade |
| --- | --- |
| `main.jsx` | Monta a aplicação React no elemento raiz do documento |
| `App.jsx` e `hooks/useHashRoute.js` | Lê a rota hash, seleciona a página e mantém título, skip link e foco principal |
| `components/` | Reúne navegação, rodapé, formulários Pix e componentes reutilizáveis |
| `pages/` | Implementa as telas de início, sobre, projetos, transparência, ajuda, contato e equipe |
| `services/api.js` | Centraliza chamadas REST, `Idempotency-Key` e header `X-Admin-Key` |
| `styles/` | Define estilos, responsividade e preferências de movimento reduzido |
| Vite / Nginx | Vite serve a interface em desenvolvimento; Nginx serve os arquivos compilados no Compose e encaminha `/api/` ao back-end |

A configuração da Vercel também define rewrites para a interface e `api/index.py`; a presença dessa configuração não confirma que exista um deploy de produção ativo.

### Back-end

`back/app/` contém a API FastAPI, os validadores de entrada, os serviços de persistência e os adaptadores Pix. O diagrama separa o caminho comum da requisição dos caminhos alternativos de pagamento.

```mermaid
flowchart LR
    cliente["Vite ou Nginx<br/>proxy /api"] --> app["main.py<br/>factory FastAPI"]
    app --> middleware["Middlewares<br/>CORS, rate limit, tamanho e headers"]
    middleware --> routers["api/v1/<br/>health, donations, contact, org,<br/>transparency, admin e webhooks"]
    routers --> schemas["Modelos Pydantic<br/>validação e respostas"]
    routers --> dbsession["db/session.py<br/>DatabaseManager e AsyncSession"]
    dbsession --> models["db/models.py<br/>Donation, WebhookEvent,<br/>ContactMessage"]
    models --> database["SQLite local<br/>ou PostgreSQL no Compose"]
    routers --> factory["providers/factory.py<br/>seleciona PaymentGateway"]
    factory --> stripeProvider["StripePixProvider<br/>Pix BRL e validação de webhook"]
    factory --> brcode["StaticPixBrCodeProvider<br/>BR Code usando PIX_KEY"]
    stripeProvider --> stripeApi["API Stripe"]
    stripeApi -->|POST /webhooks/stripe<br/>Stripe-Signature| middleware
```

| Parte do back-end | Responsabilidade |
| --- | --- |
| `main.py` | Cria a aplicação, configura ciclo de vida, middlewares e registro dos roteadores |
| Middlewares e `core/` | Aplicam CORS, rate limit, limite de payload, headers, validação de produção e redação de dados em logs |
| `api/v1/` | Implementa endpoints de saúde, doações, webhooks, contato, canais, transparência e administração |
| Modelos Pydantic | Validam payloads/consultas e descrevem respostas da API |
| `db/session.py` e `db/models.py` | Criam sessões SQLAlchemy assíncronas e representam doações, eventos e mensagens |
| `providers/factory.py` e `payment_port.py` | Selecionam o adaptador conforme configuração e definem o contrato do provedor |
| `StripePixProvider` | Solicita cobranças Pix em BRL e valida assinatura dos webhooks recebidos |
| `StaticPixBrCodeProvider` | Gera código EMV BR Code pela variável `PIX_KEY`; não recebe webhook |
| `webhooks.py` | Encaminha eventos assinados ao provedor para verificação, deduplica por ID e atualiza o estado da doação |
| `admin.py` | Protege consulta de mensagens/doações e confirmação manual do provedor estático |

O schema é criado por `Base.metadata.create_all` na inicialização; não há migrações Alembic. O banco padrão local é SQLite, e o Docker Compose configura PostgreSQL 17.

### API principal

| Método e rota | Uso no projeto |
| --- | --- |
| `GET /api/v1/health` | Verificação de saúde da API |
| `POST /api/v1/donations/pix` | Criação de doação Pix; aceita `Idempotency-Key` |
| `GET /api/v1/donations/{id}/status` | Consulta do estado da doação |
| `POST /api/v1/webhooks/stripe` | Recepção de eventos Stripe com `Stripe-Signature` |
| `POST /api/v1/contact` | Registro de contato com consentimento obrigatório |
| `GET /api/v1/org/info` | Informações institucionais e canais configurados |
| `GET /api/v1/transparency/summary` | Totais agregados de doações confirmadas |
| `GET /api/v1/admin/messages` | Lista mensagens; requer `X-Admin-Key` |
| `GET /api/v1/admin/donations` | Lista doações; requer `X-Admin-Key` |
| `PATCH /api/v1/admin/donations/{id}/confirm` | Confirma manualmente doação `static_pix`; requer `X-Admin-Key` |

## Funcionalidades

| Funcionalidade | Descrição |
| --- | --- |
| Website institucional | Páginas de início, sobre, projetos, transparência, como ajudar e contato, com navegação por hash |
| Doação Pix | Formulário de valor, CPF, nome e e-mail; exibe QR Code e código copia e cola |
| Acompanhamento Pix | Consulta o estado da cobrança Stripe; o painel permite confirmar manualmente pagamentos do provedor estático |
| Contato | Recebe mensagens categorizadas como alimentos, voluntariado ou dúvidas; exige aceite explícito no formulário |
| Transparência | Exibe contagem e valor agregado somente das doações com status `succeeded` |
| Área da equipe | Chave de acesso por `X-Admin-Key` para consultar mensagens e doações com contato/documento mascarados |
| Canais institucionais | Instagram fixo no código; WhatsApp, Facebook, e-mail e telefone opcionais por configuração de ambiente |

## Requisitos funcionais

Os requisitos abaixo são **inferidos das funcionalidades e rotas existentes**; não foram encontrados como especificação formal aprovada pela ONG ou pela disciplina.

| ID | Requisito funcional inferido | Evidência no código |
| --- | --- | --- |
| RF-01 | Apresentar as páginas institucionais e permitir navegação entre elas | `front/src/App.jsx`, `front/src/pages/` |
| RF-02 | Solicitar uma doação Pix em BRL e devolver os dados para pagamento | `POST /api/v1/donations/pix`, provedores Pix |
| RF-03 | Consultar o estado de uma doação e receber atualizações Stripe | Rota de status e webhook; deduplicação por `WebhookEvent.event_id` |
| RF-04 | Receber mensagens classificadas e exigir consentimento LGPD | `POST /api/v1/contact`, `CreateContactRequest` |
| RF-05 | Consultar um resumo agregado de doações confirmadas | `GET /api/v1/transparency/summary` |
| RF-06 | Permitir que a equipe consulte mensagens e doações e confirme Pix estático | Rotas `/api/v1/admin/*` protegidas por `X-Admin-Key` |
| RF-07 | Expor informações institucionais e canais opcionais | `GET /api/v1/org/info` |
| RF-08 | Disponibilizar uma verificação de saúde da API | `GET /api/v1/health` |

## Requisitos não funcionais

Esta tabela também descreve propriedades **observadas no código e nos testes**, não uma certificação nem uma especificação externa.

| ID | Requisito não funcional inferido | Evidência e limite conhecido |
| --- | --- | --- |
| RNF-01 | Validar e limitar entradas da API | Modelos Pydantic, limites de valor/comprimento, validação de CPF e middleware de corpo máximo (padrão de 64 KiB) |
| RNF-02 | Restringir chamadas e endurecer respostas | CORS configurável, `TrustedHostMiddleware` quando hosts são configurados, rate limit em memória, headers de segurança; os padrões de desenvolvimento não devem ser usados como configuração de produção |
| RNF-03 | Reduzir exposição de dados pessoais | CPF/contato mascarados e HMAC para indexação, redação de CPF/e-mail/segredos em logs e aceite explícito no contato; nome e mensagem de contato ficam armazenados em texto |
| RNF-04 | Permitir uso acessível por teclado e tecnologias assistivas | Skip link, foco após navegação, rótulos ARIA e fechamento do menu por Escape; testes axe cobrem páginas selecionadas e desabilitam a regra de contraste |
| RNF-05 | Suportar execução local e em contêiner | SQLite local, PostgreSQL no Compose, Vite, FastAPI e Nginx; o schema usa `create_all`, sem migrações versionadas |
| RNF-06 | Não expor a documentação interativa em produção | `/api/docs` é habilitada fora de `APP_ENV=production`; o comportamento é definido em `back/app/main.py` |

## Estado de implementação

“Implementado” significa que existe implementação no repositório; não confirma operação real em produção. Recursos que dependem de contas ou chaves externas são indicados como condicionais.

| Item | Estado | O que existe e o que falta |
| --- | --- | --- |
| RF-01 — páginas e navegação | Implementado | Seis páginas públicas e rota `#/equipe` estão registradas no app React. |
| RF-02 — criar doação Pix | Parcial / configurável | Adaptadores Stripe e BR Code existem. Stripe requer credenciais e habilitação do meio de pagamento; BR Code requer `PAYMENT_PROVIDER=static_pix` e `PIX_KEY`. Testes usam mocks, não uma cobrança real. |
| RF-03 — acompanhar doação | Parcial por provedor | Status e webhook Stripe assinado estão implementados; eventos repetidos são deduplicados. Pix estático não recebe webhook e depende de confirmação manual no painel. |
| RF-04 — mensagens de contato | Implementado | API valida categoria, conteúdo e consentimento, persiste a mensagem e mascara/hash do contato. Não há envio automático para e-mail/serviço externo. |
| RF-05 — transparência | Implementado | API agrega quantidade e centavos de registros `succeeded`; não é um relatório financeiro detalhado nem validação contábil. |
| RF-06 — painel da equipe | Implementado com escopo limitado | Usa chave compartilhada no header; não há contas individuais, papéis, sessões ou fluxo de recuperação de acesso. |
| RF-07 — canais públicos | Parcial / configurável | Instagram e dados institucionais básicos estão no código. WhatsApp, Facebook, e-mail e telefone dependem de variáveis, vazias por padrão. |
| RF-08 — saúde da API | Implementado | Endpoint simples usado também pelos healthchecks dos contêineres. |
| Segurança e privacidade | Controles parciais | Há controles técnicos listados abaixo; o repositório não demonstra conformidade legal integral, avaliação de impacto ou política de retenção. |
| Deploy | Configuração presente; operação não confirmada | Há `vercel.json` e Docker Compose; não foi verificado deploy de produção ativo nem credenciais reais. |
| Conteúdo institucional oficial | Pendente de validação/insumos | O backlog aguarda documentos e textos confirmados pela organização; o conteúdo atual é do protótipo acadêmico. |

## Testes

| Arquivo/suíte | O que os testes verificam |
| --- | --- |
| `back/tests/unit/test_security_and_logging.py` | Normalização/rejeição de CPF, redação de CPF/e-mail/segredos em logs e formato de HMAC/mascaramento |
| `back/tests/unit/test_pix_providers.py` | Estrutura EMV e CRC-16 do BR Code, exigência de `PIX_KEY` e parâmetros Stripe Pix/BRL e idempotência |
| `back/tests/integration/test_health.py` | Resposta de healthcheck, headers básicos e rejeição de origem CORS não permitida |
| `back/tests/integration/test_donations_and_webhooks.py` | Limites de valor/CPF, criação Pix, status, assinatura inválida e repetição de webhook |
| `back/tests/integration/test_contact_org_transparency.py` | Consentimento obrigatório, registro/máscara de contato, canais institucionais e resumo sem dados pessoais |
| `back/tests/integration/test_admin_and_org_config.py` | Chave administrativa, respostas sem hashes, confirmação apenas de Pix estático e canais configuráveis |
| `back/tests/security/test_hardening.py` | Validação de segredos em produção, limite de payload, rate limit, HSTS, erro sanitizado e entrada Vercel |
| `front/src/__tests__/App.test.jsx` | Montagem do React, navegação hash e acessibilidade básica da página inicial |
| `front/src/__tests__/PixDonation.test.jsx` | Validação de CPF, envio da doação, idempotency key e exibição do Pix |
| `front/src/__tests__/ContatoForm.test.jsx` | Consentimento antes do envio, submissão do contato e verificação axe da página |
| `front/src/__tests__/OngPages.test.jsx` | Rotas sobre/projetos/transparência/equipe, dados agregados e fluxo do painel |
| `front/src/__tests__/AccessibilityAndSecurity.test.jsx` | Contraste de dois tokens, skip link, Escape, QR externo não confiável e associação de erros a campos |
| `scripts/ai_hooks/test_hooks.py` | Guardrails de comandos/segredos, bootstrap de sessão e stop gate; não testa funcionalidades do website/API |

Os testes de acessibilidade executam axe em páginas selecionadas com a verificação automatizada de contraste desabilitada; há um teste separado para dois tokens de cor, não uma auditoria WCAG completa.

## Melhorias futuras

Itens pendentes do [backlog do projeto](docs/workflow/BACKLOG_MELHORIAS.md):

| Item | Estado no backlog | Descrição |
| --- | --- | --- |
| Conteúdo institucional validado | Aguardando insumos | Adicionar documentos e textos oficiais somente após recebê-los da ONG e revisar o protótipo |
| Migrações de banco | Pendente | Introduzir Alembic antes de evoluir schema em ambiente PostgreSQL |
| Resumo de transparência em “Como ajudar” | Pendente | Destacar também nessa página os totais agregados já disponíveis na API |
| Política de retenção e solicitações de titulares | Recomendação identificada nesta revisão | Definir e documentar retenção/expurgo e procedimentos; ainda não consta como tarefa no backlog |

## Executar localmente

Requer Python 3.14, `uv`, Node.js 24 e npm. O back-end usa SQLite por padrão. Se precisar personalizar as configurações, crie `back/.env` a partir de `back/.env.example`; não coloque credenciais reais no repositório.

Em um terminal:

```bash
cd back
uv sync
uv run uvicorn app.main:app --reload
```

Em outro terminal:

```bash
cd front
npm ci
npm run dev
```

O Vite informa o endereço da interface e encaminha `/api` para `http://127.0.0.1:8000`. O endpoint `/api/docs` fica disponível fora do ambiente `production`. Para gerar pagamentos, configure Stripe ou `PAYMENT_PROVIDER=static_pix` com `PIX_KEY` no ambiente do back-end.

### Docker Compose

Na raiz do repositório, com Docker e o plugin Compose instalados:

```bash
docker compose up --build
```

- Website: <http://localhost:8080>
- API: <http://localhost:8000>
- Documentação interativa em desenvolvimento: <http://localhost:8000/api/docs>

O Compose usa PostgreSQL 17 e persiste os dados no volume `pg_data`. As credenciais padrão declaradas no Compose são para desenvolvimento local, não para produção.

### Executar os testes

Back-end (a partir de `back/`):

```bash
uv run pytest -q --tb=short
```

Front-end (a partir de `front/`):

```bash
npm test
npm run build
```

Guardrails de IA (a partir da raiz):

```bash
python -m unittest scripts.ai_hooks.test_hooks
```

## Licença

O repositório inclui [`LICENSE`](LICENSE) com o texto da **Apache License, Version 2.0**. Consulte o arquivo para os termos completos.
