// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: coleta dados, cria cobrança Pix e apresenta QR, status e erros.

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { usePreferences } from '../hooks/usePreferences';
import { createPixDonation, fetchDonationStatus, getTranslatedApiError } from '../services/api';
import {
  copyTextToClipboard,
  extractCpfDigits,
  formatCpfInput,
  isValidCpfDigits,
} from '../utils/formatters';

const PRESET_AMOUNTS = [
  { label: 'R$ 20', cents: 2000 },
  { label: 'R$ 50', cents: 5000 },
  { label: 'R$ 100', cents: 10000 },
];

const SAFE_PNG_DATA_URI_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

// isTrustedAsaasQrImage: Recebe a URL da imagem; aceita apenas Data URI PNG ou domínio HTTPS Asaas confiável.
function isTrustedAsaasQrImage(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (SAFE_PNG_DATA_URI_RE.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'asaas.com' || parsed.hostname.endsWith('.asaas.com'))
    );
  } catch {
    return false;
  }
}

// PixDonationCard: Gerencia valor, CPF e doador, solicita a cobrança Pix e exibe QR Code/status.
export default function PixDonationCard() {
  const { t } = usePreferences();
  const [amountCents, setAmountCents] = useState(5000);
  const [customReais, setCustomReais] = useState('50');
  const [donorCpf, setDonorCpf] = useState('');
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [charge, setCharge] = useState(null);

  useEffect(() => {
    if (!charge || charge.status !== 'pending' || charge.provider !== 'asaas') {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await fetchDonationStatus(charge.donation_id);
        if (updated.status !== charge.status) {
          setCharge((prev) => (prev ? { ...prev, status: updated.status } : prev));
        }
      } catch {
        // Mantém a cobrança em segundo plano e tenta novamente na próxima consulta.
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [charge]);

// handlePreset: Recebe um valor em centavos e atualiza os campos de valor da doação.
  const handlePreset = (cents) => {
    setAmountCents(cents);
    setCustomReais(String(cents / 100));
    setError('');
  };

// handleCustomChange: Recebe o evento do campo personalizado e converte reais digitados em centavos.
  const handleCustomChange = (event) => {
    const raw = event.target.value;
    setCustomReais(raw);
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      setAmountCents(Math.round(parsed * 100));
    } else {
      setAmountCents(0);
    }
    if (error) setError('');
  };

// handleCpfChange: Recebe o evento do campo CPF e aplica máscara e limpeza de erro.
  const handleCpfChange = (event) => {
    setDonorCpf(formatCpfInput(event.target.value));
    if (error) setError('');
  };

// handleSubmit: Recebe o envio do formulário, valida CPF/valor e cria a cobrança Pix.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const digits = extractCpfDigits(donorCpf);
    if (digits.length !== 11) {
      setError(t.pix.errCpf);
      return;
    }
    if (!isValidCpfDigits(digits)) {
      setError(t.pix.errInvalidCpf);
      return;
    }
    if (amountCents < 500) {
      setError(t.pix.errMinAmount);
      return;
    }
    if (amountCents > 1000000) {
      setError(t.pix.errMaxAmount);
      return;
    }

    setLoading(true);
    setQrImgFailed(false);
    try {
      const result = await createPixDonation({
        amount_cents: amountCents,
        donor_cpf: digits,
        donor_name: donorName.trim(),
        donor_email: donorEmail.trim(),
      });
      setCharge(result);
    } catch (err) {
      setError(getTranslatedApiError(err, t, 'pix'));
    } finally {
      setLoading(false);
    }
  };

// handleCopyCode: Copia o código Pix Copia e Cola para a área de transferência e confirma visualmente.
  const handleCopyCode = async () => {
    if (!charge?.pix_copy_paste) return;
    if (await copyTextToClipboard(charge.pix_copy_paste)) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 3000);
    }
  };

  const hasError = Boolean(error);
  const cpfDigitsCount = extractCpfDigits(donorCpf).length;
  const isCpfComplete = cpfDigitsCount === 11;
  const cpfHint =
    cpfDigitsCount === 0
      ? t.pix.cpfHintEmpty
      : isCpfComplete
        ? t.pix.cpfHintComplete
        : t.pix.cpfHintProgress.replace('{count}', String(cpfDigitsCount));
  const cpfDescribedBy = hasError ? 'pix-cpf-hint pix-form-error' : 'pix-cpf-hint';
  const trustedQrImg = charge && !qrImgFailed && isTrustedAsaasQrImage(charge.qr_image_url);
  const isStaticPix = charge?.provider === 'static_pix';
  const isFallbackNotice = Boolean(charge && (isStaticPix || charge.fallback_used));
  const providerLabel = charge
    ? charge.provider_label ||
      (isStaticPix ? t.pix.providerStaticLabel : t.pix.providerAsaasLabel)
    : '';
  const statusText = charge
    ? charge.status === 'succeeded'
      ? t.pix.statusPaid
      : charge.status === 'expired'
        ? t.pix.statusExpired
        : t.pix.statusPending
    : '';

  return (
    <section className="ca-pix" id="doar-pix" aria-labelledby="pix-heading">
      <div className="container">
        <div className="ca-pix__box">
          <div className="ca-pix__head">
            <p className="eyebrow">{t.pix.eyebrow}</p>
            <h2 className="ca-section-title" id="pix-heading">
              {t.pix.heading}
            </h2>
            <p className="ca-section-subtitle">{t.pix.subtitle}</p>
          </div>

          <form className="ca-pix__form" onSubmit={handleSubmit} noValidate>
            <fieldset className="ca-pix__presets">
              <legend>{t.pix.presetLegend}</legend>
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
                {t.pix.customAmountLabel}
                <input
                  id="pix-custom-amount"
                  type="number"
                  min="5"
                  step="1"
                  value={customReais}
                  onChange={handleCustomChange}
                  aria-invalid={hasError && amountCents < 500 ? 'true' : undefined}
                  aria-describedby={hasError ? 'pix-amount-hint pix-form-error' : 'pix-amount-hint'}
                />
                <span id="pix-amount-hint" className="ca-pix__cpf-hint">
                  {t.pix.minAmountHint}
                </span>
              </label>

              <label htmlFor="pix-donor-cpf">
                {t.pix.cpfLabel}
                <input
                  id="pix-donor-cpf"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={14}
                  placeholder={t.pix.cpfPlaceholder}
                  value={donorCpf}
                  onChange={handleCpfChange}
                  aria-invalid={hasError ? 'true' : undefined}
                  aria-describedby={cpfDescribedBy}
                  required
                />
                <span
                  id="pix-cpf-hint"
                  className={`ca-pix__cpf-hint${isCpfComplete ? ' is-complete' : ''}`}
                >
                  {cpfHint}
                </span>
              </label>

              <label htmlFor="pix-donor-name">
                {t.pix.nameLabel}
                <input
                  id="pix-donor-name"
                  type="text"
                  autoComplete="name"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                />
              </label>

              <label htmlFor="pix-donor-email">
                {t.pix.emailLabel}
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
              {loading ? t.pix.submitting : t.pix.submit}
            </button>
          </form>

          {charge && (
            <div className="ca-pix__result" aria-live="polite">
              <div className="ca-pix__qr">
                {trustedQrImg ? (
                  <img
                    src={charge.qr_image_url}
                    alt={t.pix.qrAlt}
                    width={200}
                    height={200}
                    onError={() => setQrImgFailed(true)}
                  />
                ) : (
                  <QRCodeSVG
                    value={charge.pix_copy_paste}
                    size={200}
                    title={t.pix.qrAlt}
                  />
                )}
              </div>

              <div className="ca-pix__copy">
                <p className="ca-pix__provider">
                  {t.pix.providerLabelPrefix} <strong>{providerLabel}</strong>
                </p>
                <p className="ca-pix__status">
                  {t.pix.statusLabel} <strong>{statusText}</strong>
                </p>
                {isFallbackNotice && (
                  <p className="ca-pix__notice" role="note">
                    {t.pix.staticFallbackNotice}
                  </p>
                )}
                <label htmlFor="pix-copy-paste-field">{t.pix.copyPasteLabel}</label>
                <textarea
                  id="pix-copy-paste-field"
                  readOnly
                  rows={3}
                  value={charge.pix_copy_paste}
                />
                <button type="button" className="btn btn--blue" onClick={handleCopyCode}>
                  {copiedCode ? t.pix.copied : t.pix.copyBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
