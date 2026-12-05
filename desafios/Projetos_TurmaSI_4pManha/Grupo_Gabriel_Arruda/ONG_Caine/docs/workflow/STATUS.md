# Status do Workflow — ONG CAINE

- **Fase Atual:** Migração completa de Stripe para **Asaas API v3** concluída e validada em produção (`https://ongcaine.vercel.app`)
- **Branch Ativa:** `main`
- **Último Commit Base:** `eb16ff5` *(próximo commit: tradução e tratamento de erros da API no front-end e validação amigável no back-end)*
- **Planos Concluídos:** `implementation_plan.md` (migração Cloud Firestore), `0001-asaas-pix-architecture.md`

## Progresso das Fases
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

## Última Verificação Completa (Verde)
- Tarefa atual: `git diff --check` e busca estática confirmam que a chave direta e seus controles não aparecem no código de produção do front-end. O teste direcionado não pôde ser executado: falta `@testing-library/react` instalado e o projeto não possui `package-lock.json` para `npm ci`.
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
