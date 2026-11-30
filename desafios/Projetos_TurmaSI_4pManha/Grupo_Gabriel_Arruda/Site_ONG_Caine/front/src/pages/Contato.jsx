import { useEffect, useState } from 'react';
import SocialCard from '../components/SocialCard';
import {
  FacebookIcon,
  InstagramIcon,
  WhatsappIcon,
} from '../components/SocialIcons';
import { ORG, SOCIAL, getWhatsappUrl } from '../config/siteConfig';
import { fetchOrgInfo, submitContactMessage } from '../services/api';
import '../styles/contato.css';

const TOPICS = [
  {
    title: 'Dúvidas sobre a ONG',
    text: 'Saiba mais sobre nosso trabalho com PCD, pessoas com TEA e seus cuidadores.',
  },
  {
    title: 'Doações e apoio',
    text: 'Converse sobre doações de alimentos, contribuições via Pix e outras formas de colaborar.',
  },
  {
    title: 'Notícias e ações',
    text: 'Acompanhe as redes sociais e ajude a levar a mensagem de inclusão a mais pessoas.',
  },
];

export default function Contato() {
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
        });
      })
      .catch(() => {
        // Keeps local fallback config if API is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess(false);

    if (!lgpdConsent) {
      setError('É necessário marcar o consentimento LGPD para enviar sua mensagem.');
      return;
    }
    if (senderName.trim().length < 2 || senderContact.trim().length < 5 || message.trim().length < 10) {
      setError('Preencha nome, contato e uma mensagem com pelo menos 10 caracteres.');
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
      setError(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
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
          <p className="ct-hero__eyebrow">Contato</p>
          <h1 className="ct-hero__title">Vamos conversar?</h1>
          <p className="ct-hero__text">
            Tire suas dúvidas, saiba como apoiar ou acompanhe de perto o trabalho da ONG
            CAINE. Escolha seu canal de contato ou envie uma mensagem abaixo.
          </p>
          <p className="ct-hero__note">Acolhimento começa com uma boa conversa.</p>
        </div>
      </section>

      <section className="ct-channels">
        <div className="container">
          <p className="eyebrow">Encontre a ONG CAINE</p>
          <h2 className="ct-channels__title">Estamos mais perto do que você imagina</h2>

          <div className="ct-cards">
            <SocialCard
              icon={<InstagramIcon />}
              title="Instagram"
              description="Acompanhe nossas ações, histórias e momentos de inclusão."
              buttonLabel="Acessar Instagram"
              variant="magenta"
              href={channels.instagram}
            />
            <SocialCard
              icon={<WhatsappIcon />}
              title="WhatsApp"
              description="Converse com a equipe sobre dúvidas e formas de ajudar."
              buttonLabel="Conversar no WhatsApp"
              variant="green"
              href={channels.whatsapp}
            />
            <SocialCard
              icon={<FacebookIcon />}
              title="Facebook"
              description="Fique por dentro das novidades e compartilhe nossa causa."
              buttonLabel="Acessar Facebook"
              variant="blue"
              href={channels.facebook}
            />
          </div>
        </div>
      </section>

      <section className="ct-form-section" aria-labelledby="contato-form-heading">
        <div className="container">
          <div className="ct-form-card">
            <p className="eyebrow">Atendimento direto e seguro</p>
            <h2 className="ct-channels__title" id="contato-form-heading">
              Envie sua mensagem para a equipe
            </h2>

            <form className="ct-form" onSubmit={handleSubmit} noValidate>
              <label htmlFor="ct-category">
                Assunto
                <select
                  id="ct-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="alimentos">Doação de alimentos</option>
                  <option value="voluntariado">Voluntariado e parcerias</option>
                  <option value="duvidas">Dúvidas sobre a ONG</option>
                </select>
              </label>

              <label htmlFor="ct-name">
                Seu nome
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
                E-mail ou WhatsApp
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
                Mensagem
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
                <span>
                  Concordo com o uso dos meus dados exclusivamente para retorno desta
                  solicitação pela ONG CAINE (LGPD).
                </span>
              </label>

              {hasError && (
                <p id="ct-form-error" className="ct-feedback ct-feedback--error" role="alert">
                  {error}
                </p>
              )}

              {success && (
                <p className="ct-feedback ct-feedback--ok" aria-live="polite">
                  Mensagem recebida com sucesso! Nossa equipe responderá em breve.
                </p>
              )}

              <button type="submit" className="btn btn--navy" disabled={submitting}>
                {submitting ? 'Enviando...' : 'Enviar mensagem'}
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="ct-help">
        <div className="container ct-help__inner">
          <div>
            <p className="eyebrow ct-help__eyebrow">Estamos aqui para ouvir</p>
            <h2 className="ct-help__title">Como podemos ajudar você?</h2>
            <p className="ct-help__text">
              Quer conhecer a ONG, contribuir ou tirar uma dúvida? Sua mensagem é
              bem-vinda. Fale conosco pelo formulário ou pelas redes!
            </p>
            <p className="ct-help__location">{ORG.location}</p>
          </div>

          <ul className="ct-topics">
            {TOPICS.map((topic) => (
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
