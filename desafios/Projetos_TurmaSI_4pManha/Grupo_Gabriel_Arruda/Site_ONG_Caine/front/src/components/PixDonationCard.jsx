import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { createPixDonation, fetchDonationStatus } from '../services/api';

const PRESET_AMOUNTS = [
  { label: 'R$ 20', cents: 2000 },
  { label: 'R$ 50', cents: 5000 },
  { label: 'R$ 100', cents: 10000 },
];

function isTrustedStripeQrUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'stripe.com' || parsed.hostname.endsWith('.stripe.com'))
    );
  } catch {
    return false;
  }
}

export default function PixDonationCard() {
  const [amountCents, setAmountCents] = useState(5000);
  const [customReais, setCustomReais] = useState('50');
  const [donorCpf, setDonorCpf] = useState('');
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [charge, setCharge] = useState(null);

  useEffect(() => {
    if (!charge || charge.status !== 'pending' || charge.provider !== 'stripe') {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await fetchDonationStatus(charge.donation_id);
        if (updated.status !== charge.status) {
          setCharge((prev) => (prev ? { ...prev, status: updated.status } : prev));
        }
      } catch {
        // Silent retry on transient polling error
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [charge]);

  const handlePreset = (cents) => {
    setAmountCents(cents);
    setCustomReais(String(cents / 100));
    setError('');
  };

  const handleCustomChange = (event) => {
    const raw = event.target.value;
    setCustomReais(raw);
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 1) {
      setAmountCents(Math.round(parsed * 100));
    } else {
      setAmountCents(0);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const digits = donorCpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      setError('Informe um CPF válido com 11 dígitos para gerar o Pix.');
      return;
    }
    if (amountCents < 100) {
      setError('O valor mínimo da doação é R$ 1,00.');
      return;
    }

    setLoading(true);
    try {
      const result = await createPixDonation({
        amount_cents: amountCents,
        donor_cpf: digits,
        donor_name: donorName.trim(),
        donor_email: donorEmail.trim(),
      });
      setCharge(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao gerar o Pix.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!charge?.pix_copy_paste || !navigator.clipboard) return;
    await navigator.clipboard.writeText(charge.pix_copy_paste);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const hasError = Boolean(error);
  const trustedQrImg = charge && isTrustedStripeQrUrl(charge.qr_image_url);

  return (
    <section className="ca-pix" id="doar-pix" aria-labelledby="pix-heading">
      <div className="container">
        <div className="ca-pix__box">
          <div className="ca-pix__head">
            <p className="eyebrow">Doação exclusiva via Pix</p>
            <h2 className="ca-section-title" id="pix-heading">
              Contribua agora com segurança
            </h2>
            <p className="ca-section-subtitle">
              Pagamento processado exclusivamente via Pix em reais (BRL), sem taxas extras no formulário.
            </p>
          </div>

          <form className="ca-pix__form" onSubmit={handleSubmit} noValidate>
            <fieldset className="ca-pix__presets">
              <legend>Escolha o valor da contribuição</legend>
              <div className="ca-pix__preset-row">
                {PRESET_AMOUNTS.map((item) => (
                  <button
                    key={item.cents}
                    type="button"
                    className={`ca-pix__chip${amountCents === item.cents ? ' is-selected' : ''}`}
                    aria-pressed={amountCents === item.cents}
                    onClick={() => handlePreset(item.cents)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="ca-pix__fields">
              <label htmlFor="pix-custom-amount">
                Outro valor (R$)
                <input
                  id="pix-custom-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={customReais}
                  onChange={handleCustomChange}
                  aria-invalid={hasError && amountCents < 100 ? 'true' : undefined}
                  aria-describedby={hasError ? 'pix-form-error' : undefined}
                />
              </label>

              <label htmlFor="pix-donor-cpf">
                CPF do doador (exigido para Pix)
                <input
                  id="pix-donor-cpf"
                  type="text"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  value={donorCpf}
                  onChange={(e) => setDonorCpf(e.target.value)}
                  aria-invalid={hasError ? 'true' : undefined}
                  aria-describedby={hasError ? 'pix-form-error' : undefined}
                  required
                />
              </label>

              <label htmlFor="pix-donor-name">
                Nome (opcional)
                <input
                  id="pix-donor-name"
                  type="text"
                  autoComplete="name"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                />
              </label>

              <label htmlFor="pix-donor-email">
                E-mail para recibo (opcional)
                <input
                  id="pix-donor-email"
                  type="email"
                  autoComplete="email"
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                />
              </label>
            </div>

            {hasError && (
              <p id="pix-form-error" className="ca-pix__error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn--navy" disabled={loading}>
              {loading ? 'Gerando Pix...' : 'Gerar QR Code Pix'}
            </button>
          </form>

          {charge && (
            <div className="ca-pix__result" aria-live="polite">
              <div className="ca-pix__qr">
                {trustedQrImg ? (
                  <img
                    src={charge.qr_image_url}
                    alt="QR Code Pix para doação à ONG CAINE"
                    width={200}
                    height={200}
                  />
                ) : (
                  <QRCodeSVG
                    value={charge.pix_copy_paste}
                    size={200}
                    title="QR Code Pix para doação à ONG CAINE"
                  />
                )}
              </div>

              <div className="ca-pix__copy">
                <p className="ca-pix__status">
                  Status:{' '}
                  <strong>
                    {charge.status === 'succeeded'
                      ? 'Doação confirmada! Muito obrigado.'
                      : 'Aguardando pagamento Pix'}
                  </strong>
                </p>
                <label htmlFor="pix-copy-paste-field">Código Pix Copia e Cola</label>
                <textarea
                  id="pix-copy-paste-field"
                  readOnly
                  rows={3}
                  value={charge.pix_copy_paste}
                />
                <button type="button" className="btn btn--blue" onClick={handleCopy}>
                  {copied ? 'Código copiado!' : 'Copiar código Pix'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
