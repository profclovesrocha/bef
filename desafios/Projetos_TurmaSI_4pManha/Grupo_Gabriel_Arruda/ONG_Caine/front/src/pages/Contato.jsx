// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade: apresenta canais de contato e envia mensagens com consentimento LGPD.

import { useEffect, useState } from 'react';
import SocialCard from '../components/SocialCard';
import {
  FacebookIcon,
  InstagramIcon,
  WhatsappIcon,
} from '../components/SocialIcons';
import { CONTACT, ORG, SOCIAL, getWhatsappUrl } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import { fetchOrgInfo, getTranslatedApiError, submitContactMessage } from '../services/api';
import '../styles/contato.css';

// Carrega os canais públicos da ONG e controla validação, envio e retorno do formulário de contato.
export default function Contato() {
  const { t } = usePreferences();
  const copy = t.contato;

  const [category, setCategory] = useState('alimentos');
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [message, setMessage] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [channels, setChannels] = useState({
    instagram: SOCIAL.instagram,
    whatsapp: getWhatsappUrl(),
    facebook: SOCIAL.facebook,
    phone: CONTACT.phone,
  });

  useEffect(() => {
    let active = true;
    fetchOrgInfo()
      .then((info) => {
        if (!active || !info) return;
        setChannels({
          instagram: info.instagram_url || SOCIAL.instagram,
          whatsapp: getWhatsappUrl(info.whatsapp_url || ''),
          facebook: info.facebook_url || SOCIAL.facebook,
          phone: info.public_phone || CONTACT.phone,
        });
      })
      .catch(() => {
        // Keeps local fallback config if API is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

// Valida os campos e o consentimento, envia a mensagem e atualiza o estado de sucesso ou erro.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess(false);

    if (!lgpdConsent) {
      setError(copy.errConsent);
      return;
    }
    if (senderName.trim().length < 2 || senderContact.trim().length < 5 || message.trim().length < 10) {
      setError(copy.errFields);
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({
        category,
        sender_name: senderName.trim(),
        sender_contact: senderContact.trim(),
        message: message.trim(),
        lgpd_consent: lgpdConsent,
      });
      setSuccess(true);
      setSenderName('');
      setSenderContact('');
      setMessage('');
      setLgpdConsent(false);
    } catch (err) {
      setError(getTranslatedApiError(err, t, 'contato'));
    } finally {
      setSubmitting(false);
    }
  };

  const hasError = Boolean(error);

  return (
    <>
      <section className="ct-hero">
        <div className="container">
          <span className="ct-hero__bar" aria-hidden="true" />
          <p className="ct-hero__eyebrow">{copy.eyebrow}</p>
          <h1 className="ct-hero__title">{copy.title}</h1>
          <p className="ct-hero__text">{copy.text}</p>
          <p className="ct-hero__note">{copy.note}</p>
        </div>
      </section>

      <section className="ct-channels">
        <div className="container">
          <p className="eyebrow">{copy.channelsEyebrow}</p>
          <h2 className="ct-channels__title">{copy.channelsTitle}</h2>

          <div className="ct-cards">
            <SocialCard
              icon={<InstagramIcon />}
              title={copy.cards.instagramTitle}
              description={copy.cards.instagramDesc}
              buttonLabel={copy.cards.instagramBtn}
              variant="magenta"
              href={channels.instagram}
            />
            <SocialCard
              icon={<WhatsappIcon />}
              title={copy.cards.whatsappTitle}
              description={copy.cards.whatsappDesc}
              buttonLabel={copy.cards.whatsappBtn}
              variant="green"
              href={channels.whatsapp}
            />
            <SocialCard
              icon={<FacebookIcon />}
              title={copy.cards.facebookTitle}
              description={copy.cards.facebookDesc}
              buttonLabel={copy.cards.facebookBtn}
              variant="blue"
              href={channels.facebook}
            />
          </div>
        </div>
      </section>

      <section className="ct-form-section" aria-labelledby="contato-form-heading">
        <div className="container">
          <div className="ct-form-card">
            <p className="eyebrow">{copy.formEyebrow}</p>
            <h2 className="ct-channels__title" id="contato-form-heading">
              {copy.formTitle}
            </h2>

            <form className="ct-form" onSubmit={handleSubmit} noValidate>
              <label htmlFor="ct-category">
                {copy.categoryLabel}
                <select
                  id="ct-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="alimentos">{copy.categories.alimentos}</option>
                  <option value="voluntariado">{copy.categories.voluntariado}</option>
                  <option value="duvidas">{copy.categories.duvidas}</option>
                </select>
              </label>

              <label htmlFor="ct-name">
                {copy.nameLabel}
                <input
                  id="ct-name"
                  type="text"
                  autoComplete="name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  aria-invalid={hasError ? 'true' : undefined}
                  aria-describedby={hasError ? 'ct-form-error' : undefined}
                  required
                />
              </label>

              <label htmlFor="ct-contact">
                {copy.contactLabel}
                <input
                  id="ct-contact"
                  type="text"
                  autoComplete="email"
                  value={senderContact}
                  onChange={(e) => setSenderContact(e.target.value)}
                  aria-invalid={hasError ? 'true' : undefined}
                  aria-describedby={hasError ? 'ct-form-error' : undefined}
                  required
                />
              </label>

              <label htmlFor="ct-message">
                {copy.messageLabel}
                <textarea
                  id="ct-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  aria-invalid={hasError ? 'true' : undefined}
                  aria-describedby={hasError ? 'ct-form-error' : undefined}
                  required
                />
              </label>

              <label className="ct-consent" htmlFor="ct-lgpd">
                <input
                  id="ct-lgpd"
                  type="checkbox"
                  checked={lgpdConsent}
                  onChange={(e) => setLgpdConsent(e.target.checked)}
                  aria-invalid={hasError && !lgpdConsent ? 'true' : undefined}
                  aria-describedby={hasError ? 'ct-form-error' : undefined}
                />
                <span>{copy.lgpdConsent}</span>
              </label>

              {hasError && (
                <p id="ct-form-error" className="ct-feedback ct-feedback--error" role="alert">
                  {error}
                </p>
              )}

              {success && (
                <p className="ct-feedback ct-feedback--ok" aria-live="polite">
                  {copy.successMsg}
                </p>
              )}

              <button type="submit" className="btn btn--navy" disabled={submitting}>
                {submitting ? copy.submitting : copy.submitBtn}
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="ct-help">
        <div className="container ct-help__inner">
          <div>
            <p className="eyebrow ct-help__eyebrow">{copy.helpEyebrow}</p>
            <h2 className="ct-help__title">{copy.helpTitle}</h2>
            <p className="ct-help__text">{copy.helpText}</p>
            <p className="ct-help__location">{ORG.location}</p>
            {channels.phone && (
              <p className="ct-help__location">
                <a href={channels.whatsapp} target="_blank" rel="noopener noreferrer">
                  WhatsApp: {channels.phone}
                </a>
              </p>
            )}
          </div>

          <ul className="ct-topics">
            {copy.topics.map((topic) => (
              <li key={topic.title}>
                <h3 className="ct-topic__title">{topic.title}</h3>
                <p className="ct-topic__text">{topic.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
