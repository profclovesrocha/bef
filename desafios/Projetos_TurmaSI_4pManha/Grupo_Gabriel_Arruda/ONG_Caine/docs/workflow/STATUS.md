# Status do Workflow — ONG CAINE

- **Fase Atual:** Proteção contra força bruta no acesso da equipe
- **Branch Ativa:** `gabrielcaricchio-protecao-forca-bruta-login`
- **Último Commit Base:** `93d5943`
- **Planos Concluídos:** `implementation_plan.md` (migração Cloud Firestore), `0001-asaas-pix-architecture.md`

## Progresso das Fases
- [x] README comparado com rotas, páginas, endpoints administrativos, testes, variáveis, Docker e scripts atuais
- [x] Rotas públicas de Publicações e APIs administrativas de projetos/publicações documentadas
- [x] Comentários de funções e módulos revisados para explicar finalidade, dados recebidos e resultados no front-end, back-end e API serverless; nenhuma linha executável foi alterada
- [x] Comentários genéricos e placeholders substituídos por explicações sobre responsabilidades, entradas, saídas e simulações dos testes
- [x] Cobertura documental dos testes concluída nos arquivos `ApiCoverage.test.jsx` e `FormsAndFormatters.test.jsx`, antes sem cabeçalho de responsabilidade
- [x] Fase 0–5: Governança/guardrails IA, Front React 19, Back Python 3.14/FastAPI, Pix + BR Code, Postman e CI/CD Vercel
- [x] Segurança, Features ONG, Responsividade e WCAG 2.1 AA
- [x] Docker Compose (`backend` + `frontend` Nginx) e `readme.md` atualizado
- [x] Tema Claro/Escuro, Idiomas (`pt-BR`, `en`, `es`), Escala de Fonte (`85%`–`130%`), Máscara CPF (`000.000.000-00`), botão `Doar` e correção de deploy Vercel na `main`
- [x] Correção de erro 500/422 na geração do QR Code Pix, fallback `PIX_KEY` e opção de copiar a chave Pix
- [x] Remoção do banco local (SQLite/PostgreSQL/SQLAlchemy), camada Cloud Firestore (`google-cloud-firestore`), `firebase.json`, `firestore.rules` e `firestore.indexes.json`
- [x] Provisionamento do banco Cloud Firestore `(default)` (`STANDARD`, `southamerica-east1`) e deploy de `firestore.rules` + `firestore.indexes.json` em `ongcaine-eac59`
- [x] Cadastro de `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID` e `FIREBASE_SERVICE_ACCOUNT_JSON` na Vercel (`ongcaine`), redeploy e validação live em produção (`200 OK`)
- [x] Remoção integral da Stripe no código (`back/`, `front/`, `api/`, `vercel.json`, dependências) e na Vercel (`STRIPE_*` env vars e flag `stripe-pix-enabled`)
- [x] Implementação TDD do `AsaasPixProvider` (`POST /v3/payments` para `>= R$ 5,00` e `POST /v3/pix/qrCodes/static` para `R$ 1,00–R$ 4,99`), webhook `/api/v1/webhooks/asaas` (`asaas-access-token` com match por `payment.id` e `pixQrCodeId`), flag `asaas-pix-enabled`, cadastro de `ASAAS_API_KEY` + `ASAAS_WEBHOOK_TOKEN` na Vercel e validação live
- [x] Remoção da exibição e cópia da chave Pix direta na tela de doação; QR Code e código Pix Copia e Cola preservados
- [x] Docker Compose local multiplataforma: Firestore Emulator sem credenciais, portas de host configuráveis e CORS alinhado à porta do front-end
- [x] Limite de cinco falhas de autenticação administrativa por IP/minuto, compartilhado entre rotas, com resposta `429` e `Retry-After`

## Última Verificação Completa (Verde)
- Proteção contra força bruta: back-end `53/53` pytest, front-end `54/54` Vitest, Ruff e mypy aprovados; Bandit não executou porque o Controle de Aplicativos bloqueou o binário. `npm ci` reportou 2 vulnerabilidades nas dependências (1 baixa, 1 crítica).
- O rate limiter usa armazenamento em memória por processo; a adoção de armazenamento compartilhado está registrada no backlog.
- Verificação desta tarefa de comentários: back-end `52/52` pytest; front-end `54/54` Vitest; API flags `3/3` testes e typecheck; Ruff, ESLint e `git diff --check` aprovados. O diff contém somente comentários.
- Docker: schema e build aprovados; stack com Firestore Emulator iniciou saudável no host Windows usando portas alternativas, com website, API direta e API via proxy retornando `200`.
- Suítes completas após a correção: back-end `52/52` pytest e front-end `54/54` Vitest.
- A verificação abaixo registra o estado de cobertura e deploy da etapa anterior; não foi recalculada nesta tarefa de documentação.
- Hooks: `8/8` (`unittest`)
- Vercel Flags (`api/`): `tsc --noEmit` + `3/3` (`node --test flags.test.mjs`)
- Back-end: `50/50` (`pytest`, `93.95%` cobertura), `ruff`, `mypy app ../api/index.py` (28 arquivos), `bandit`, `validate_contract.py` (19 rotas OpenAPI / 21 requests Postman)
- Front-end: `36/36` (`vitest` + `axe-core` em 9 arquivos), `eslint`, `vite build`
- Docker Compose: `docker compose config -q` válido (sem serviço `db` local)
- Produção Vercel (`https://ongcaine.vercel.app`, `ongcaine-jw1h4t824-gabriel-team12.vercel.app`):
  - `GET /api/v1/health`: `200 OK` (`"database": "firestore"`, `"payment_provider": "asaas"`)
  - `GET /api/flags`: `200 OK` (`"asaas-pix-enabled": true`, `"source": "vercel-flags"`)
  - `POST /api/v1/webhooks/asaas` (sem token): `401`
  - `POST /api/v1/donations/pix`: `201 Created` (`"provider": "asaas"`, `"fallback_used": false`, QR Code Base64 + Copia e Cola gerados com sucesso)
  - Webhook Asaas registrado: `4e272b92-2384-4843-94c1-024581bcf6e7` (`ENABLED: True` → `https://ongcaine.vercel.app/api/v1/webhooks/asaas`)

## Próximo Passo Exato
1. Nenhuma pendência bloqueante para pagamentos Pix via Asaas em produção.
2. Seguir itens opcionais do backlog em `docs/workflow/BACKLOG_MELHORIAS.md` (`IMP-005`, `IMP-006`, `IMP-007`, `IMP-010`) conforme prioridade do projeto.
