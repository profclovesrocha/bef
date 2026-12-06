// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade deste arquivo: apresenta formas de apoiar a ONG, incluindo doação Pix e contato.

import PixDonationCard from '../components/PixDonationCard';
import { ROUTES } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import '../styles/como-ajudar.css';

// Monta opções de contribuição com conteúdo localizado e ligações para as seções correspondentes.
export default function ComoAjudar() {
  const { t } = usePreferences();
  const copy = t.comoAjudar;

// Desloca a página até a seção solicitada, sem animação quando o usuário reduz movimentos.
  const scrollToSection = (id) => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <>
      <section className="ca-hero">
        <div className="container">
          <p className="ca-hero__eyebrow">
            <span className="eyebrow">{copy.eyebrow}</span>
          </p>
          <h1 className="ca-hero__title">{copy.title}</h1>
          <p className="ca-hero__subtitle">{copy.subtitle}</p>
          <p className="ca-hero__text">{copy.text}</p>
          <button
            type="button"
            className="btn btn--navy"
            onClick={() => scrollToSection('formas-de-contribuir')}
          >
            {copy.btnWays}
          </button>
        </div>
      </section>

      <section className="ca-ways" id="formas-de-contribuir">
        <div className="container">
          <p className="eyebrow">{copy.waysEyebrow}</p>
          <h2 className="ca-section-title">{copy.waysTitle}</h2>
          <p className="ca-section-subtitle">{copy.waysSubtitle}</p>

          <div className="ca-cards">
            <article className="ca-card ca-card--food">
              <span className="ca-card__number">01</span>
              <h3 className="ca-card__title">{copy.foodTitle}</h3>
              <p className="ca-card__text">{copy.foodText}</p>
              <p className="ca-card__label">{copy.foodLabel}</p>
              <p className="ca-card__hint">{copy.foodHint}</p>
              <a className="btn btn--red" href={`#${ROUTES.contato}`}>
                {copy.foodBtn}
              </a>
            </article>

            <article className="ca-card ca-card--money">
              <span className="ca-card__number">02</span>
              <h3 className="ca-card__title">{copy.moneyTitle}</h3>
              <p className="ca-card__text">{copy.moneyText}</p>
              <p className="ca-card__label">{copy.moneyLabel}</p>
              <p className="ca-card__hint">{copy.moneyHint}</p>
              <button
                type="button"
                className="btn btn--blue"
                onClick={() => scrollToSection('doar-pix')}
              >
                {copy.moneyBtn}
              </button>
            </article>
          </div>
        </div>
      </section>

      <PixDonationCard />

      <section className="ca-steps">
        <div className="container">
          <div className="ca-steps__head">
            <p className="eyebrow">{copy.stepsEyebrow}</p>
            <h2 className="ca-section-title">{copy.stepsTitle}</h2>
          </div>

          <ol className="ca-steps__list">
            {copy.steps.map((step, index) => (
              <li key={step.title} className="ca-step">
                <span className="ca-step__number">{index + 1}</span>
                <h3 className="ca-step__title">{step.title}</h3>
                <p className="ca-step__text">{step.text}</p>
              </li>
            ))}
          </ol>

          <p className="ca-steps__note">{copy.stepsNote}</p>
        </div>
      </section>

      <section className="ca-cta">
        <div className="container ca-cta__inner">
          <div>
            <h2 className="ca-cta__title">{copy.ctaTitle}</h2>
            <p className="ca-cta__text">{copy.ctaText}</p>
          </div>
          <a className="btn btn--red" href={`#${ROUTES.contato}`}>
            {copy.ctaBtn}
          </a>
        </div>
      </section>
    </>
  );
}
