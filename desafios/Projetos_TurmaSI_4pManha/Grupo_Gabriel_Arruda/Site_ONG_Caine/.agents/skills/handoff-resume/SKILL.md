---
name: handoff-resume
description: Recupera o contexto do projeto ONG CAINE em menos de 800 tokens apos troca de sessao ou esgotamento de tokens, e salva checkpoint antes de encerrar.
---

# Handoff & Continuidade Zero-Loss

## Ao Iniciar uma Sessão (Bootstrap)
1. Leia `docs/workflow/STATUS.md` integralmente (deve ter < 80 linhas).
2. Verifique `git status -s` e `git log -n 5 --oneline`.
3. Localize a próxima tarefa `- [ ]` indicada em `STATUS.md`.
4. **Não** leia arquivos fora do escopo da tarefa ativa; use `rg -n` e leituras fatiadas.

## Ao Encerrar ou Atingir Limite de Tokens
1. Rode os testes do módulo alterado (`pytest -q --tb=short` ou `npx vitest run --reporter=dot`).
2. Atualize `docs/workflow/STATUS.md` com:
   - Último commit verde / estado do working tree
   - Tarefa em andamento e próximo passo exato (comando + arquivo)
   - Decisões ou bloqueios abertos
3. Se uma tarefa estiver verde, faça commit atômico antes de encerrar.
