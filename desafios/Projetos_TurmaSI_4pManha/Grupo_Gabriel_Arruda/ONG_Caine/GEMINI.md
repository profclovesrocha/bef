# ONG CAINE — Regras Globais de Engenharia & Continuidade de IA

## 1. Bootstrap Rápido (Zero-Loss Handoff)
Antes de explorar o repositório:
1. Leia `docs/workflow/STATUS.md` (estado atual, último commit verde e próxima tarefa `- [ ]`).
2. Rode `git status -s` e `git log -n 3 --oneline`.
3. Só leia arquivos da tarefa ativa usando `rg -n` primeiro e `read_file` fatiado (`<= 150` linhas).

## 2. Stack e Versões Obrigatórias
- **Back-end (`back/`)**: Python `3.14` (`uv`), FastAPI, Pydantic v2, SQLAlchemy async, `pytest`, `ruff`, `mypy`, `bandit`.
- **Front-end (`front/`)**: React 19, Vite 8, Node `24`, `vitest`, `@testing-library/react`, `eslint`.
- **Pagamentos**: **Asaas API v3** exclusivamente via **Pix** (`billingType="PIX"`, BRL), sem cartão/boleto; fallback EMV BR Code apenas se configurado via env `PIX_KEY`.
- **Deploy**: Gate obrigatório no GitHub Actions (`CI`) antes de merge em `main` → deploy automático na Vercel (`vercel.json`).

## 3. Disciplina TDD (Iron Law)
- **NENHUM código de produção sem teste falhando primeiro** (Red → Green → Refactor).
- Rode a suíte completa antes de concluir qualquer tarefa (`uv run pytest -q --tb=short` e `npx vitest run --reporter=dot`).
- Bugs descobertos exigem teste de regressão falhando antes da correção.

## 4. Segurança, Boas Práticas e LGPD
- **Nunca** commite segredos, chaves Asaas (`$aact_*`), tokens ou CPF/dados sensíveis literais no código (use sempre `.env` / variáveis de ambiente).
- **LGPD**: minimize dados coletados; nunca registre CPF, e-mail completo ou tokens em logs; exija consentimento explícito em formulários de contato.
- **OWASP**: valide entradas com Pydantic v2, aplique CORS restrito, headers de segurança (`CSP`, `nosniff`, `X-Frame-Options`), rate limit e verificação obrigatória de token em webhooks Asaas (`asaas-access-token`) + idempotência.
- **Acessibilidade (PCD/TEA)**: contraste WCAG AA, navegação por teclado, `aria-label` claros e suporte a `prefers-reduced-motion`.

## 5. Economia de Tokens & Auto-Melhoria
- Respeite `.geminiignore` (nunca leia `node_modules/`, `venv/`, `.venv/`, `dist/`, lockfiles).
- Use flags silenciosas em testes/linters (`-q --tb=short`, `--reporter=dot`, `--output-format=concise`).
- Ao concluir cada tarefa: faça commit atômico, atualize `docs/workflow/STATUS.md` e registre melhorias detectadas em `docs/workflow/BACKLOG_MELHORIAS.md`.

## 6. Papéis no Swarm (`/swarm`)
- `coordinator`: gerencia `STATUS.md`, contratos OpenAPI e merges.
- `backend-dev`: `back/` (FastAPI, Asaas Pix, DB, Pytest TDD).
- `frontend-dev`: `front/` (React, acessibilidade, Vitest TDD).
- `qa-sec-auditor`: OWASP, LGPD, revisão cruzada e `BACKLOG_MELHORIAS.md`.
- `devops-vercel`: `.github/workflows/`, `vercel.json`, Docker e Postman CI.
