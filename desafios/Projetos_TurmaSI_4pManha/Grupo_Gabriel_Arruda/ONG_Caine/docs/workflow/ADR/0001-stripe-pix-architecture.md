# ADR-0001: Arquitetura de Pagamentos Pix via Stripe e Fallback Configurável

- **Status:** Aceito (Fase 0)
- **Data:** 2026-11-28

## Contexto
A ONG CAINE deseja receber doações exclusivamente por **Pix**, utilizando `@[plugin:stripe]` e destinando os valores à chave CPF `71696297478`.
Pela documentação oficial da Stripe (`docs.stripe.com/payments/pix` e `docs.stripe.com/payments/link/pix`):
1. A Stripe gera QR Codes Pix via `PaymentIntent` (`currency="brl"`) e liquida os fundos na conta bancária cadastrada no Dashboard da conta Stripe (não aceita chave Pix arbitrária por chamada de API).
2. A categoria *Non-profits and charities* possui restrições no *Pix on Link* e exige aprovação KYC na Stripe Brasil.

## Decisão
1. Definir uma porta `PaymentGateway` (`Protocol`) em `back/app/providers/payment_port.py`.
2. Implementar `StripePixProvider` (`stripe_pix.py`) configurado estritamente para `pix` (`currency="brl"`), nunca habilitando cartão/boleto, com `Idempotency-Key` e verificação HMAC em `POST /api/v1/webhooks/stripe`.
3. Implementar `StaticPixBrCodeProvider` (`static_pix_brcode.py`) seguindo o padrão EMVCo/BACEN para geração de Pix Copia-e-Cola utilizando **exclusivamente** a variável de ambiente `PIX_KEY` (nunca hardcoded no código ou Git) como fallback caso `PAYMENT_PROVIDER=static_pix` seja selecionado.
4. Dados sensíveis de doadores (CPF/e-mail) são minimizados, redigidos dos logs e protegidos conforme LGPD.
