# Backlog de Melhoria Contínua (Kaizen / QA-Sec Auditor)

Itens identificados automaticamente durante desenvolvimento, revisão e auditoria para execução contínua sem comprometer entregas em andamento:

| ID | Área | Melhoria Proposta | Prioridade | Status |
| :--- | :--- | :--- | :--- | :--- |
| IMP-001 | Front-end | Corrigir `front/index.html` que ainda aponta para o protótipo estático em vez de `/src/main.jsx` | Alta | Concluído (Fase 1) |
| IMP-002 | Front-end | Extrair CSS inline de `front/src/pages/Inicio.jsx` para `front/src/styles/inicio.css` | Média | Concluído (Fase 1) |
| IMP-003 | Front-end | Atualizar `document.title` dinamicamente por rota para leitores de tela | Média | Concluído (Fase 4) |
| IMP-004 | Segurança | Garantir CSP estrita em `vercel.json` e redação automática de CPF/e-mail nos logs do FastAPI | Alta | Concluído (Fases 2 e 5) |
| IMP-005 | Conteúdo | Popular `documentos/` com estatuto/requisitos reais da ONG CAINE assim que fornecidos e ajustar textos institucionais finais | Média | Aguardando usuário |
| IMP-006 | Back-end/DB | Definir política de versionamento de documentos, backups agendados e TTL no Cloud Firestore | Média | Pendente |
| IMP-007 | Front-end | Exibir resumo de transparência também em destaque na página `Como ajudar` | Baixa | Pendente |
| IMP-008 | DevOps/Vercel | Provisionar `ASAAS_API_KEY` + `ASAAS_WEBHOOK_TOKEN`, `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON` e remover variáveis/flags Stripe na Vercel (`ongcaine`) | Alta | Concluído |
| IMP-009 | Segurança/Vercel | Permitir imagens `https:` na CSP `img-src` de `vercel.json` para suportar `cover_image_url` (`https://`) em publicações sem bloqueio em produção | Média | Concluído |
| IMP-010 | Front-end/Testes | Eliminar warnings de `act(...)` em `App.test.jsx` e `OngPages.test.jsx` causados por `fetch` assíncrono inicial em `FeatureFlagsProvider` e `Projetos` | Baixa | Pendente |
| IMP-011 | Pagamentos/Asaas | Chave Pix EVP na conta Asaas para QR Code dinâmico e liquidação regular | Baixa | Concluído (EVP ativa) |
| IMP-012 | Qualidade/Documentação | Adicionar checagem estática para impedir comentários placeholder genéricos em arquivos de produção | Baixa | Pendente |
| IMP-013 | DevOps/Docker | Iniciar Firestore Emulator local e permitir portas de host configuráveis para execução multiplataforma | Média | Concluído |
| IMP-014 | Qualidade/Documentação | Validar periodicamente rotas, funcionalidades e comandos do README contra o código e os manifests | Média | Concluído nesta atualização |
| IMP-015 | Segurança/Back-end | Usar armazenamento compartilhado para contadores de rate limit e manter a proteção contra força bruta entre processos/instâncias serverless | Alta | Pendente |
