# Status do Workflow — ONG CAINE

- **Fase Atual:** Concluído — Documentação `readme.md` atualizada com arquitetura, acessibilidade, canais oficiais, deploy Vercel e testes
- **Branch Ativa:** `main`
- **Último Commit Base:** `76a0966`
- **Planos Concluídos:** `implementation_plan.md`

## Progresso das Fases
- [x] Fase 0–5: Governança/guardrails IA, Front React 19, Back Python 3.14/FastAPI, Pix Stripe + BR Code, Postman e CI/CD Vercel
- [x] Segurança, Features ONG, Responsividade e WCAG 2.1 AA
- [x] Docker Compose (`db` Postgres 17 + `backend` + `frontend` Nginx) e `readme.md` completo
- [x] Tema Claro/Escuro, Idiomas (`pt-BR`, `en`, `es`), Escala de Fonte (`85%`–`130%`), Máscara CPF (`000.000.000-00`), botão `Doar` e correção de deploy Vercel na `main`
- [x] Correção de erro 500/422 na geração do QR Code Pix, fallback `PIX_KEY` e opção de copiar a chave Pix

## Última Verificação Executada (Verde)
- Hooks: `8/8` (`unittest`)
- Back-end: `30/30` (`pytest`), `ruff`, `mypy app ../api/index.py` (24 arquivos), `bandit`, `validate_contract.py` (10 rotas OpenAPI / 8 requests Postman)
- Front-end: `22/22` (`vitest` + `axe-core` em 6 arquivos), `eslint`, `vite build`

## Próximo Passo Exato
Executar `git push origin main` para publicar na Vercel e configurar `PIX_KEY` e/ou `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` no painel da Vercel (`ongcaine`).
