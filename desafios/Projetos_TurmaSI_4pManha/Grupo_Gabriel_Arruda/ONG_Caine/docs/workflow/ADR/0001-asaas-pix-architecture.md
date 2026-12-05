# ADR-0001: Arquitetura de Pagamentos Pix via Asaas e Fallback Configurável

- **Status:** Aceito (Migração Stripe -> Asaas v3)
- **Data:** 2026-12-04

## Contexto
A ONG CAINE recebe doações exclusivamente por **Pix** em **BRL** (`currency="brl"`). Para eliminar o bloqueio de KYC da conta Stripe Brasil e simplificar a liquidação nacional de Pix com QR Code dinâmico e webhook autenticado, a plataforma migrou integralmente para a **API v3 do Asaas**.

## Decisão
1. Manter a porta `PaymentGateway` (`Protocol`) em `back/app/providers/payment_port.py`.
2. Remover completamente dependências, rotas, variáveis de ambiente, CSP e flags da Stripe.
3. Implementar `AsaasPixProvider` (`back/app/providers/asaas_pix.py`) configurado exclusivamente para `billingType="PIX"` via `POST /v3/payments` + `GET /v3/payments/{id}/pixQrCode`, com `externalReference` idempotente e validação constante (`hmac.compare_digest`) do cabeçalho `asaas-access-token` em `POST /api/v1/webhooks/asaas`.
4. Manter `StaticPixBrCodeProvider` (`static_pix_brcode.py`) seguindo o padrão EMVCo/BACEN utilizando **exclusivamente** a variável de ambiente `PIX_KEY` como fallback caso `PAYMENT_PROVIDER=static_pix` seja selecionado ou a API Asaas falhe.
5. Dados sensíveis de doadores (CPF/e-mail) são minimizados, redigidos dos logs e protegidos conforme LGPD.
