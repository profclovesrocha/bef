# Plataforma Web da ONG CAINE

## Equipe e mentoria

**Disciplina:** Framework Back-end · Sistemas de Informação, 4º período (manhã)

**Mentor / professor:** [Cloves Rocha](https://github.com/profclovesrocha)

**Equipe:** [Alexandre Costa Mafra II](https://github.com/rebecc11), [Arthur Moraes de Souza](https://github.com/moraesarthur933-dev), [Gabriel Arruda Caricchio](https://github.com/GabrielCaricchio), [Jonathan Freitas de Campos](https://github.com/jonapro23), [Kauã Vinicius Correia](https://github.com/kauavcorreia), [Marcos Matheus Gomes Nerys](https://github.com/marcosmatheus1828-dotcom) e [João Marcos Rodrigues de Melo](https://github.com/joaomarcosrodriguesdemelo38-coder).

![Python 3.14](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)
![Pydantic v2](https://img.shields.io/badge/Pydantic-v2-E92063?logo=pydantic&logoColor=white)
![Firebase Firestore](https://img.shields.io/badge/Firebase-Firestore-FFCA28?logo=firebase&logoColor=black)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-testes-6E9F18?logo=vitest&logoColor=white)
![Pytest](https://img.shields.io/badge/pytest-testes-0A9EDC?logo=pytest&logoColor=white)
![Asaas Pix](https://img.shields.io/badge/Asaas-Pix-0030B9?logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deploy-000000?logo=vercel&logoColor=white)
![Apache License 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)

Projeto acadêmico da disciplina de **Framework Back-end** do curso de Sistemas de Informação. O repositório reúne o website institucional acessível e multi-idioma da **ONG CAINE** (Centro de Apoio e Integração para pessoas com deficiência, pessoas com TEA e seus cuidadores) e uma API FastAPI para doações exclusivas via **Pix**, atendimento com consentimento LGPD, transparência agregada e painel administrativo.

> Este projeto foi desenvolvido como entrega acadêmica em apoio à causa da ONG CAINE. Confira sempre os canais oficiais da organização para comunicados institucionais atualizados.

- **Aplicação publicada (Vercel):** <https://ongcaine.vercel.app/>
- **Canais oficiais:** [Instagram (@ongcaine)](https://www.instagram.com/ongcaine/) · [Facebook (ongcaineoficial)](https://www.facebook.com/ongcaineoficial) · [WhatsApp (+55 81 98322-3220)](https://wa.me/5581983223220) *(sem e-mail de contato público)*

---

## Arquitetura

### Front-end

`front/` contém a interface React 19 compilada pelo Vite 8. A navegação usa rotas hash (`#/`, `#/sobre-nos`, `#/projetos`, `#/publicacoes`, `#/transparencia`, `#/como-ajudar`, `#/contato` e `#/equipe`). Links da página de Publicações dependem da feature flag `publications-page-enabled`.

```mermaid
flowchart LR
    pessoa["Pessoa usuária"] --> entrada["main.jsx<br/>monta a aplicação React"]
    entrada --> prefs["PreferencesContext<br/>tema, idioma e escala de fonte"]
    prefs --> app["App.jsx + useHashRoute<br/>seleciona página, título e foco"]
    app --> shell["Header (barra A11y + nav) e Footer"]
    app --> paginas["pages/<br/>8 rotas institucionais e painel"]
    paginas --> componentes["components/<br/>PixDonationCard, SocialCard, Logo"]
    paginas --> servico["services/api.js<br/>chamadas REST /api/v1"]
    servico -->|desenvolvimento| vite["Vite<br/>proxy /api"]
    servico -->|Docker Compose| nginx["Nginx<br/>estáticos + proxy /api"]
    servico -->|Vercel| vercel["Vercel Rewrites<br/>estáticos + /api/index.py"]
    vite --> api["FastAPI"]
    nginx --> api
    vercel --> api
```

| Parte do front-end | Responsabilidade |
| --- | --- |
| `main.jsx` | Monta a aplicação React no elemento `#root` |
| `context/PreferencesContext.jsx` e `hooks/usePreferences.js` | Gerenciam tema claro/escuro (`data-theme`), idioma (`pt-BR`, `en`, `es`) e escala de fonte (`85%`–`130%`) persistidos em `localStorage` |
| `i18n/translations.js` | Centraliza as traduções completas em Português (Brasil), Inglês e Espanhol |
| `App.jsx` e `hooks/useHashRoute.js` | Lê a rota hash, atualiza título dinâmico, região `aria-live`, skip link e foco principal |
| `components/` | Cabeçalho com barra de acessibilidade (`A-`/`A`/`A+`, tema e idioma), rodapé com canais oficiais, formulário Pix e cartões sociais |
| `pages/` | Telas Início, Sobre nós, Projetos, Publicações, Transparência, Como ajudar, Contato e Painel da Equipe |
| `utils/formatters.js` | Máscara progressiva de CPF (`000.000.000-00`), validação MOD-11 (`isValidCpfDigits`) e cópia para área de transferência com fallback |
| `services/api.js` | Chamadas REST `/api/v1`, envio de `Idempotency-Key`, header `X-Admin-Key` e parsing de erros string e array Pydantic (422) |
| `styles/` | Tokens CSS semânticos para modo claro/escuro com contraste WCAG AA (`>= 4.5:1`), responsividade (`320px+`) e `prefers-reduced-motion` |

### Back-end

`back/app/` contém a API FastAPI (Python 3.14), validadores Pydantic v2, persistência assíncrona com **Firebase Cloud Firestore** (`google-cloud-firestore`) e adaptadores Pix. O entrypoint `api/index.py` exporta `app` no nível superior para execução serverless nativa na Vercel.

```mermaid
flowchart LR
    cliente["Vite, Nginx ou Vercel"] --> app["main.py<br/>create_app + fallback degradado 503"]
    app --> middleware["Middlewares<br/>CORS, TrustedHost, rate limit, tamanho e headers OWASP"]
    middleware --> routers["api/v1/<br/>health, donations, contact, org,<br/>transparency, admin, projects, publications e webhooks"]
    routers --> schemas["Pydantic v2<br/>validação de entrada e CPF"]
    routers --> repo["db/repository.py<br/>FirestoreRepository (AsyncClient)"]
    repo --> models["db/models.py<br/>DonationRecord, WebhookEventRecord, ContactMessageRecord, ProjectRecord, PublicationRecord"]
    models --> database["Firebase Cloud Firestore (Standard Edition)<br/>autenticado via Service Account na Vercel"]
    routers --> factory["providers/factory.py<br/>seleciona PaymentGateway"]
    factory -->|ASAAS_API_KEY| asaasProvider["AsaasPixProvider<br/>Pix BRL e token webhook"]
    factory -->|static_pix ou fallback PIX_KEY| brcode["StaticPixBrCodeProvider<br/>EMV BR Code CRC-16"]
    asaasProvider --> asaasApi["API Asaas v3"]
    asaasApi -->|POST /webhooks/asaas<br/>asaas-access-token| middleware
```

| Parte do back-end | Responsabilidade |
| --- | --- |
| `api/index.py` e `app/main.py` | Exportam a instância ASGI `app`, configuram ciclo de vida, middlewares e fallback `503` diagnosticável na Vercel em caso de configuração inválida |
| `core/config.py` | Carrega e sanitiza variáveis de ambiente (remove aspas/espaços, decodifica `FIREBASE_SERVICE_ACCOUNT_JSON` em JSON ou Base64) e valida credenciais/segredos obrigatórios em `APP_ENV=production` |
| `core/security.py` e `core/logging.py` | Validam CPF (MOD-11), geram hash HMAC-SHA256 (`hash_pii`) e mascaramento LGPD, aplicam rate limit (`60/minute`), limite de payload (64 KiB), headers OWASP e redação automática de CPF/e-mail/segredos nos logs |
| `api/v1/` | Endpoints de saúde, doações Pix, webhooks Asaas, contato LGPD, canais públicos, projetos, publicações, transparência agregada e administração |
| `db/repository.py`, `db/models.py` e `db/memory_repository.py` | Gerenciam coleções Cloud Firestore (`donations`, `webhook_events`, `contact_messages`, `projects`, `publications`, `system_state`) com seed idempotente e repositório em memória exclusivo para testes (`APP_ENV=test`) |
| `providers/factory.py` e `payment_port.py` | Selecionam `AsaasPixProvider` ou `StaticPixBrCodeProvider` com fallback automático para `PIX_KEY` quando `ASAAS_API_KEY` estiver ausente ou falhar (`AsaasApiError`) |

### API principal

| Método e rota | Uso no projeto |
| --- | --- |
| `GET /api/v1/health` | Verificação de saúde da API (`200` quando operacional; `503` na Vercel se falhar validação de variáveis de produção) |
| `POST /api/v1/donations/pix` | Criação de doação Pix em BRL; aceita `Idempotency-Key` e retorna QR/EMV |
| `GET /api/v1/donations/{id}/status` | Consulta do estado da doação (`pending`, `succeeded`, `failed`, `expired`) |
| `POST /api/v1/webhooks/asaas` | Recepção de eventos Asaas autenticados (`asaas-access-token`) com deduplicação idempotente |
| `POST /api/v1/contact` | Registro de mensagem de contato/alimentos com consentimento LGPD obrigatório |
| `GET /api/v1/org/info` | Informações institucionais, canais públicos e provedor configurado |
| `GET /api/v1/transparency/summary` | Totais agregados (quantidade e centavos) das doações com status `succeeded` |
| `GET /api/v1/admin/messages` | Lista mensagens com contato mascarado; requer `X-Admin-Key` |
| `GET /api/v1/admin/donations` | Lista doações com documento mascarado; requer `X-Admin-Key` |
| `PATCH /api/v1/admin/donations/{id}/confirm` | Confirma manualmente doação `static_pix` (`pending` → `succeeded`); requer `X-Admin-Key` |
| `PATCH /api/v1/admin/donations/{id}/reject` | Rejeita uma doação pendente; requer `X-Admin-Key` |
| `POST /api/v1/admin/donations/{id}/sync` | Sincroniza o estado de uma doação com o provedor; requer `X-Admin-Key` |
| `GET /api/v1/admin/system-status` | Retorna estado agregado dos sistemas do painel; requer `X-Admin-Key` |
| `GET /api/v1/projects` | Lista projetos públicos cadastrados pela equipe |
| `GET /api/v1/publications` | Lista publicações públicas disponíveis |
| `POST`, `PATCH`, `DELETE /api/v1/admin/projects/{id}` | Criação, edição e remoção administrativa de projetos |
| `POST`, `PATCH`, `DELETE /api/v1/admin/publications/{id}` | Criação, edição, publicação/ocultação e remoção administrativa de publicações |

---

## Funcionalidades

| Funcionalidade | Descrição |
| --- | --- |
| Website institucional | Páginas Início, Sobre nós, Projetos, Publicações, Transparência, Como ajudar e Contato, com navegação hash acessível |
| Acessibilidade visual | Alternância entre **modo claro e modo escuro** (WCAG AA) e controle de **tamanho da fonte** (`85%`, `100%`, `115%`, `130%`) persistidos localmente |
| Multi-idioma (`i18n`) | Troca instantânea entre **Português (Brasil)**, **Inglês** e **Espanhol**, atualizando `html[lang]`, títulos e textos |
| Doação Pix | Seleção de valor (`R$ 20`, `R$ 50`, `R$ 100` ou outro valor), máscara visual de CPF (`000.000.000-00`, máx. 11 dígitos), validação MOD-11, QR Code SVG/imagem e Código Copia e Cola |
| Acompanhamento Pix | Polling automático a cada 5s para cobranças `asaas` e confirmação manual via painel para cobranças `static_pix` |
| Contato LGPD | Formulário categorizado (`alimentos`, `voluntariado`, `duvidas`) com aceite obrigatório + links diretos para Instagram, WhatsApp (`+55 81 98322-3220`) e Facebook |
| Transparência | Exibe contagem e valor total arrecadado considerando apenas doações confirmadas (`succeeded`), sem expor dados pessoais |
| Área da equipe (`#/equipe`) | Acesso via `X-Admin-Key` (`ADMIN_API_KEY`) para consultar mensagens, visualizar doações mascaradas e confirmar Pix estáticos |
| Gestão de conteúdo | Projetos e publicações podem ser criados, editados, publicados/ocultados e removidos por administradores autenticados |

---

## Requisitos funcionais e não funcionais

| ID | Requisito | Evidência no código |
| --- | --- | --- |
| RF-01 | Apresentar páginas institucionais acessíveis e multi-idioma (`pt-BR`, `en`, `es`) | `front/src/App.jsx`, `front/src/i18n/translations.js`, `front/src/pages/` |
| RF-02 | Gerar cobrança Pix em BRL com validação de CPF e fallback configurável | `POST /api/v1/donations/pix`, `AsaasPixProvider`, `StaticPixBrCodeProvider` |
| RF-03 | Consultar status da doação e processar webhooks Asaas idempotentes | `GET /api/v1/donations/{id}/status`, `POST /api/v1/webhooks/asaas` |
| RF-04 | Receber mensagens de contato/doação de alimentos com aceite LGPD | `POST /api/v1/contact`, `CreateContactRequest` |
| RF-05 | Expor resumo agregado de transparência e canais públicos oficiais | `GET /api/v1/transparency/summary`, `GET /api/v1/org/info` |
| RF-06 | Permitir gestão restrita à equipe para mensagens e confirmação de Pix estático | Rotas `/api/v1/admin/*` protegidas por `X-Admin-Key` |
| RNF-01 | Validar entradas e impor limites de payload, taxa e cabeçalhos OWASP | Pydantic v2, `RequestSizeLimitMiddleware`, `RateLimitMiddleware`, `SecurityHeadersMiddleware`, `vercel.json` |
| RNF-02 | Minimizar e mascarar dados pessoais conforme LGPD | `hash_pii` (HMAC-SHA256), `mask_document`, `redact_pii` em logs |
| RNF-03 | Garantir acessibilidade (WCAG AA, teclado, tema escuro e escala de fonte) | Skip link, foco gerenciado, contraste >= 4.5:1, `PreferencesContext` e testes `axe-core` |
| RNF-04 | Impedir documentação interativa aberta e chaves fracas em produção | `/api/docs` desabilitado em `APP_ENV=production` e checagens em `validate_production_safety()` |

---

## Estado de implementação

| Item | Estado | Observações |
| --- | --- | --- |
| Páginas, tema escuro, i18n (`pt-BR`/`en`/`es`) e escala de fonte | Implementado | Validados por testes Vitest, Axe-core e inspeção E2E em `320px` e `1280px` |
| Projetos e publicações dinâmicos | Implementado | Conteúdo público consultado pela API e gestão administrativa no painel da equipe |
| Canais oficiais (Instagram, WhatsApp, Facebook) | Implementado | Links oficiais configurados por padrão no front e back, sem e-mail de contato público |
| Doação Pix (EMV BR Code estático + máscara CPF) | Implementado | Operacional via `PIX_KEY`; fallback automático quando `ASAAS_API_KEY` está ausente ou falha |
| Asaas Pix + Webhook autenticado | Implementado | Cobrança Pix dinâmica via Asaas API v3 (`POST /v3/payments` + `/pixQrCode`) e webhook `POST /api/v1/webhooks/asaas` |
| Painel da equipe e Transparência | Implementado | Requer `ADMIN_API_KEY` (≥ 16 caracteres em produção) e banco persistente |
| Persistência na Vercel | Implementado | Conectado ao Firebase Cloud Firestore (`(default)`) via `FIREBASE_SERVICE_ACCOUNT_JSON` (sem banco local nem `/tmp` efêmero) |
| Recibo por e-mail / expiração automática | Não implementado | Constam como próximos passos de evolução |

---

## Variáveis de ambiente e Deploy (Vercel + CI/CD)

### Deploy contínuo na branch `main`
- **CI (`.github/workflows/ci.yml`):** executa Gitleaks, testes dos guardrails de IA, Ruff, Mypy, Bandit, Pytest (cobertura mínima de 85%), validação de contrato OpenAPI/Postman (`postman/ong-caine.collection.json`), ESLint, Vitest + Axe-core, `vite build` e build Docker Compose.
- **Deploy na Vercel (`.github/workflows/deploy-vercel.yml` + `vercel.json`):** todo push na `main` passa pelo `ci-gate`. O deploy em produção ocorre automaticamente pela integração Git da Vercel no projeto `ongcaine` (ou via CLI/Deploy Hook caso `VERCEL_TOKEN` + `VERCEL_ORG_ID` + `VERCEL_PROJECT_ID` ou `VERCEL_DEPLOY_HOOK_URL` sejam definidos nos secrets do GitHub).

### Variáveis recomendadas na Vercel (`ongcaine` → Settings → Environment Variables)

| Variável | Exemplo / Regra | Obrigatória em `APP_ENV=production` |
| --- | --- | --- |
| `APP_ENV` | `production` | Sim (para modo produção) |
| `ALLOWED_ORIGINS` | `https://ongcaine.vercel.app` | Sim |
| `ADMIN_API_KEY` | Chave secreta aleatória com **≥ 16 caracteres** | Sim |
| `PII_HASH_SALT` | Salt aleatório com **≥ 16 caracteres** | Sim |
| `PAYMENT_PROVIDER` | `asaas` ou `static_pix` | Sim |
| `PIX_KEY` | Chave Pix oficial da ONG (usada no `static_pix` e como fallback) | Sim para `static_pix`/fallback |
| `ASAAS_API_KEY` | `$aact_prod_...` ou `$aact_hmlg_...` | Sim para modo `asaas` sem fallback |
| `ASAAS_WEBHOOK_TOKEN` | Token secreto (`authToken`) do endpoint `https://ongcaine.vercel.app/api/v1/webhooks/asaas` | Sim para modo `asaas` sem fallback |
| `FIREBASE_PROJECT_ID` | `seu-projeto-firebase` | Sim |
| `FIREBASE_DATABASE_ID` | `(default)` | Opcional (`(default)` por padrão) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | JSON completo ou Base64 da Service Account Firebase (tipo Secret) | Sim |

> **Eventos do webhook Asaas:** configure `https://ongcaine.vercel.app/api/v1/webhooks/asaas` com `PAYMENT_RECEIVED`, `PAYMENT_CONFIRMED`, `PAYMENT_OVERDUE`, `PAYMENT_DELETED` e `PAYMENT_REFUNDED`.
> **Banco Cloud Firestore + Vercel:** toda persistência fica no **Firebase Cloud Firestore** (`firestore.rules` com bloqueio direto de clientes e `firestore.indexes.json` para consultas compostas). O FastAPI na Vercel comunica-se com o Firestore via Service Account (`roles/datastore.user`).

---

## Testes

| Arquivo / suíte | Cobertura atual |
| --- | --- |
| `back/tests/unit/test_security_and_logging.py` | Normalização/rejeição de CPF, redação de CPF/e-mail/segredos em logs e HMAC/mascaramento |
| `back/tests/unit/test_pix_providers.py` | Estrutura EMV e CRC-16 do BR Code, exigência de `PIX_KEY` e integração Asaas Pix v3 |
| `back/tests/unit/test_config_and_entrypoint.py` | Sanitização de aspas/espaços, validação de produção Firebase, export AST de `api/index.py` e boot degradado `503` |
| `back/tests/unit/test_firestore_repository.py` | Parsing JSON/Base64 de Service Account, idempotência de webhooks, CRUD e agregações no `FirestoreRepository` e `InMemoryRepository` |
| `back/tests/integration/test_health.py` | Resposta de healthcheck, headers OWASP e rejeição de origem CORS não permitida |
| `back/tests/integration/test_donations_and_webhooks.py` | Limites de valor/CPF, criação Pix, fallback `PIX_KEY`/`503`, status, assinatura inválida e idempotência de webhook |
| `back/tests/integration/test_contact_org_transparency.py` | Consentimento LGPD obrigatório, canais oficiais em `/api/v1/org/info` e resumo agregado sem dados pessoais |
| `back/tests/integration/test_admin_and_org_config.py` | Chave administrativa, respostas sem hashes e confirmação exclusiva de Pix estático |
| `back/tests/security/test_hardening.py` | Validação de segredos em produção, limite de payload (413), rate limit (429), HSTS, erro sanitizado e entrada Vercel |
| `front/src/__tests__/App.test.jsx` | Montagem React, navegação hash e acessibilidade básica da página inicial |
| `front/src/__tests__/PreferencesAndI18n.test.jsx` | Modo claro/escuro (contraste WCAG AA), troca `pt-BR`/`en`/`es` e escala de fonte (`85%`–`130%`) |
| `front/src/__tests__/PixDonation.test.jsx` | Máscara visual CPF (`000.000.000-00`), limite de 11 dígitos, validação MOD-11, envio limpo, fallback SVG QR e cópia Pix |
| `front/src/__tests__/ContatoForm.test.jsx` | Consentimento LGPD, envio do formulário, links oficiais (Instagram, WhatsApp, Facebook) e verificação axe |
| `front/src/__tests__/OngPages.test.jsx` | Rotas Sobre nós (`Doar`), Projetos, Transparência e Painel da Equipe |
| `front/src/__tests__/ProjectsAndPublications.test.jsx` | Conteúdo público e operações administrativas de projetos e publicações |
| `front/src/__tests__/EquipeExpanded.test.jsx` | Abas administrativas, projetos, publicações e status do sistema |
| `front/src/__tests__/AdminAuthAndFlags.test.jsx` | Autenticação administrativa, feature flags e endpoints cobridos pelo front-end |
| `front/src/__tests__/FormsAndFormatters.test.jsx` | Validadores de formulários, datas de publicações e máscaras compartilhadas |
| `front/src/__tests__/AccessibilityAndSecurity.test.jsx` | Contraste de tokens, skip link, Escape, QR externo não confiável e associação de erros `aria-describedby` |
| `scripts/ai_hooks/test_hooks.py` | Guardrails de comandos/segredos, bootstrap de sessão e stop gate |

---

## Executar localmente

Requer **Python 3.14**, **`uv`**, **Node.js 24** e **npm**. O back-end conecta-se ao **Firebase Cloud Firestore** (usando `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON` ou `FIRESTORE_EMULATOR_HOST` com Firebase Emulator Suite local). Crie `back/.env` a partir de `back/.env.example` (nunca versione segredos).

Em um terminal (back-end):

```bash
cd back
uv sync
uv run uvicorn app.main:app --reload
```

Em outro terminal (front-end):

```bash
cd front
npm ci
npm run dev
```

O Vite encaminha `/api` para `http://127.0.0.1:8000` e `/api/docs` fica disponível fora de `APP_ENV=production`.

### Docker Compose

Na raiz do repositório:

```bash
docker compose up -d --wait
```

Use Docker Desktop com **Linux containers** no Windows (WSL 2 recomendado), ou Docker Engine + Compose no Linux. O Firestore Emulator inicia automaticamente para desenvolvimento local; não são necessárias credenciais Firebase. Seus dados locais do emulador são descartáveis ao remover o container. Se as portas `8000` ou `8080` já estiverem ocupadas, defina portas livres antes de iniciar. Por exemplo, no PowerShell:

```powershell
$env:BACKEND_PORT = "18000"
$env:FRONTEND_PORT = "18080"
docker compose up -d --wait
```

No Linux, use `BACKEND_PORT=18000 FRONTEND_PORT=18080 docker compose up -d --wait`. O endereço da API usa a porta de backend escolhida; o front-end ajusta automaticamente a origem CORS para a porta configurada. Os padrões continuam sendo `8000` e `8080`.

- **Website (Nginx):** <http://localhost:8080>
- **API:** <http://localhost:8000>
- **Documentação interativa:** <http://localhost:8000/api/docs>
- **Chave local do Painel da Equipe (`#/equipe`):** `change-me-local-admin-key` (definida para desenvolvimento local em `docker-compose.yml`)

### Executar todas as verificações

Back-end (a partir de `back/`):

```bash
uv run pytest -v --tb=short
uv run ruff check . ../api/index.py
uv run mypy app ../api/index.py
uv run bandit -r app ../api -q
uv run python scripts/validate_contract.py
```

Front-end (a partir de `front/`):

```bash
npm test
npm run lint
npm run build
```

Guardrails de IA (a partir da raiz):

```bash
python3 -m unittest -v scripts/ai_hooks/test_hooks.py
```

---

## Melhorias futuras

Itens pendentes registrados em [`docs/workflow/BACKLOG_MELHORIAS.md`](docs/workflow/BACKLOG_MELHORIAS.md):

| ID | Área | Melhoria proposta | Estado |
| --- | --- | --- | --- |
| `IMP-005` | Conteúdo | Incorporar estatuto, relatórios e textos institucionais validados pela ONG | Aguardando insumos |
| `IMP-006` | Back-end / DB | Definir política de versionamento de documentos e backups agendados no Cloud Firestore | Pendente |
| `IMP-007` | Front-end | Exibir resumo de transparência também na página **Como ajudar** | Pendente |
| `IMP-008` | DevOps / Vercel | Provisionar `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON` e credenciais Asaas na Vercel (`ongcaine`) | Concluído |
| — | LGPD / Recibos | Definir política de retenção de dados, envio opcional de recibo por e-mail e expiração agendada de cobranças `static_pix` | Recomendado |

---

## Licença

O repositório inclui [`LICENSE`](LICENSE) com o texto da **Apache License, Version 2.0**. Consulte o arquivo para os termos completos.
