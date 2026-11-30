import { ROUTES, SOCIAL } from '../config/siteConfig';
import '../styles/inicio.css';

const ARROW_UP_RIGHT = 'M7 17 17 7M8 7h9v9';
const ARROW_DOWN = 'M12 5v14m0 0-6-6m6 6 6-6';

function Icon({ path, size = 18, stroke = 'currentColor' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={stroke}
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const HEART = 'M12 20.5C6 16.5 3 13 3 9.2 3 6.6 5 4.8 7.3 4.8c1.7 0 3.4 1 4.7 3 1.3-2 3-3 4.7-3C19 4.8 21 6.6 21 9.2c0 3.8-3 7.3-9 11.3z';
const SPARKLE = 'M12 3v6m0 6v6M3 12h6m6 0h6M6 6l3 3m6 6 3 3m0-12-3 3m-6 6-3 3';

function HeroArt() {
  return (
    <div className="in-art">
      <svg viewBox="0 0 480 520" role="img"
        aria-label="Ilustração de um adulto e duas crianças em um jardim, lado a lado">
        <path d="M0 520V240C0 107 107 0 240 0s240 107 240 240v280z" fill="#dce8fb" />
        <circle cx="352" cy="118" r="42" fill="#e8203a" opacity=".92" />
        <g fill="#fff" opacity=".95">
          <ellipse cx="110" cy="130" rx="40" ry="12" />
          <ellipse cx="132" cy="120" rx="22" ry="14" />
          <ellipse cx="384" cy="210" rx="30" ry="9" />
        </g>
        <path d="M-20 420C80 360 200 370 300 410s150 20 200-10V520H-20z" fill="#b7cdf1" />
        {/* crianças e adulto */}
        <g>
          <circle cx="122" cy="330" r="25" fill="#1a4a94" />
          <rect x="92" y="358" width="60" height="110" rx="28" fill="#1a4a94" />
          <circle cx="358" cy="326" r="25" fill="#e8203a" />
          <rect x="328" y="354" width="60" height="114" rx="28" fill="#e8203a" />
          <path d="M205 334 152 378M275 334l55 40" stroke="#0b2a5b" strokeWidth="16" strokeLinecap="round" />
          <circle cx="240" cy="262" r="33" fill="#0b2a5b" />
          <rect x="196" y="302" width="88" height="170" rx="42" fill="#0b2a5b" />
        </g>
        <path d="M0 452C120 424 360 424 480 452V520H0z" fill="#1a4a94" />
        <g transform="translate(60 468)" fill="#fff" opacity=".9">
          <circle r="6" /><circle cx="12" cy="-6" r="6" /><circle cx="24" r="6" />
        </g>
        <g transform="translate(400 470)" fill="#fff" opacity=".9">
          <circle r="5" /><circle cx="10" cy="-5" r="5" /><circle cx="20" r="5" />
        </g>
      </svg>
      <span className="in-art__label in-art__label--top"><i />cada jeito de ser importa</span>
      <span className="in-art__label in-art__label--bottom"><i />juntos, vamos mais longe</span>
    </div>
  );
}

const VALUES = [
  {
    num: '01', tone: 'pink', icon: HEART, color: '#e8203a', title: 'Acolhimento',
    text: 'Escuta atenta e respeito à singularidade de cada criança e de quem caminha ao seu lado.',
  },
  {
    num: '02', tone: 'blue', icon: SPARKLE, color: '#1a4a94', title: 'Desenvolvimento',
    text: 'Incentivo às descobertas, à autonomia e às possibilidades que florescem no próprio tempo.',
  },
  {
    num: '03', tone: 'white', icon: ARROW_UP_RIGHT, color: '#0b2a5b', title: 'Inclusão',
    text: 'Mais participação e pertencimento nos espaços onde a vida acontece: juntos, sem deixar ninguém para trás.',
  },
];

function scrollToId(id) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({
    behavior: reduced ? 'auto' : 'smooth',
    block: 'start',
  });
}

function ExternalLink({ href, className, children }) {
  const hasLink = Boolean(href);
  return (
    <a
      className={className}
      href={hasLink ? href : undefined}
      target={hasLink ? '_blank' : undefined}
      rel={hasLink ? 'noopener noreferrer' : undefined}
      aria-disabled={hasLink ? undefined : 'true'}
    >
      {children}
    </a>
  );
}

export default function Inicio() {
  return (
    <div className="in-page">
      <section className="in-hero" id="inicio">
        <div className="container in-hero__grid">
          <div>
            <p className="in-hero__eyebrow">
              <span className="in-kicker">Cuidado, inclusão e possibilidades</span>
            </p>
            <h1 className="in-hero__title">
              Toda pessoa merece espaço para <em>florescer.</em>
            </h1>
            <p className="in-hero__text">
              Acreditamos em um mundo onde cada criança é acolhida por inteiro — com
              respeito às suas singularidades e apoio para descobrir tudo o que pode ser.
            </p>
            <div className="in-hero__actions">
              <button type="button" className="in-btn in-btn--navy" onClick={() => scrollToId('sobre')}>
                Conheça a CAINE <Icon path={ARROW_DOWN} />
              </button>
              <ExternalLink className="in-link" href={SOCIAL.instagram}>
                Acompanhe nosso trabalho <Icon path={ARROW_UP_RIGHT} size={16} />
              </ExternalLink>
            </div>
            <div className="in-hero__note">
              <span className="in-hero__pin">
                <Icon path="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" size={18} />
              </span>
              <span>
                Jaboatão dos Guararapes
                <br />
                <strong>Pernambuco, Brasil</strong>
              </span>
            </div>
          </div>

          <HeroArt />
        </div>

        <div className="in-hero__bottom">
          <div className="container in-hero__bottom-inner">
            <span>Um lugar de encontro, apoio e pertencimento</span>
            <span className="in-hero__cue">DESÇA PARA CONHECER ↓</span>
          </div>
        </div>
      </section>

      <section className="in-section in-intro" id="sobre">
        <div className="container">
          <p className="in-kicker">01 / Quem somos</p>
          <div className="in-intro__grid">
            <h2 className="in-title">
              Inclusão começa quando <em>alguém acredita.</em>
            </h2>
            <div className="in-intro__copy">
              <p>
                A CAINE — Centro de Apoio e Integração — é uma organização dedicada a
                acolher crianças com deficiência e suas famílias. Nosso trabalho parte de
                uma ideia simples: cada pessoa tem seu próprio ritmo, sua própria voz e
                muito a oferecer.
              </p>
              <p>
                Com cuidado e presença, queremos ajudar a construir caminhos de
                participação, autonomia e convivência.
              </p>
              <ExternalLink className="in-link" href={SOCIAL.instagram}>
                Conheça mais sobre a CAINE <Icon path={ARROW_UP_RIGHT} size={16} />
              </ExternalLink>
            </div>
          </div>
        </div>
      </section>

      <section className="in-section in-values" id="atuacao">
        <div className="container">
          <p className="in-kicker">02 / O que nos move</p>
          <div className="in-values__head">
            <h2 className="in-title">
              Um cuidado que <em>vê a pessoa inteira.</em>
            </h2>
            <p>
              Mais do que olhar para diagnósticos, queremos reconhecer histórias,
              potências e o que cada criança precisa para participar do mundo.
            </p>
          </div>
          <div className="in-cards">
            {VALUES.map((item) => (
              <article key={item.title} className={`in-card in-card--${item.tone}`}>
                <span className="in-card__num">{item.num}</span>
                <span className="in-card__icon">
                  <Icon path={item.icon} size={24} stroke={item.color} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="in-quote">
        <div className="container">
          <span className="in-quote__mark" aria-hidden="true">“</span>
          <blockquote>
            Quando acolhemos as diferenças,
            <br />
            todo mundo cresce junto.
          </blockquote>
        </div>
      </section>

      <section className="in-section in-join" id="participar">
        <div className="container in-join__grid">
          <div className="in-join__art">
            <div className="in-join__circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="#e8203a">
                <path d={HEART} />
              </svg>
              <span className="in-join__caption">
                CUIDADO QUE
                <br />
                TRANSFORMA
              </span>
              <span className="in-join__dot" style={{ top: '12%', right: '16%', width: 18, height: 18, background: '#1a4a94' }} />
              <span className="in-join__dot" style={{ top: '30%', left: '9%', width: 12, height: 12, background: '#0b2a5b' }} />
              <span className="in-join__dot" style={{ bottom: '30%', right: '8%', width: 14, height: 14, background: '#e8203a' }} />
            </div>
          </div>
          <div className="in-join__copy">
            <p className="in-kicker">03 / Faça parte</p>
            <h2 className="in-title">
              Uma rede de cuidado se faz <em>junto.</em>
            </h2>
            <p>
              Quer conhecer melhor a CAINE, apoiar nosso trabalho ou conversar sobre uma
              parceria? Será um prazer ouvir você e encontrar um jeito de caminhar junto.
            </p>
            <a className="in-btn in-btn--red" href={`#${ROUTES.contato}`}>
              Entre em contato <Icon path={ARROW_UP_RIGHT} size={16} />
            </a>
          </div>
        </div>
      </section>

      <section className="in-insta">
        <div className="container in-insta__inner">
          <div className="in-insta__who">
            <span className="in-insta__icon">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5.5" stroke="#d61fe6" strokeWidth="2" />
                <circle cx="12" cy="12" r="4.2" stroke="#d61fe6" strokeWidth="2" />
                <circle cx="17.2" cy="6.8" r="1.2" fill="#d61fe6" />
              </svg>
            </span>
            <span>
              <strong>Tem mais CAINE no Instagram</strong>
              <small>Acompanhe as novidades e conheça nosso dia a dia.</small>
            </span>
          </div>
          <ExternalLink className="in-insta__handle" href={SOCIAL.instagram}>
            @ongcaine ↗
          </ExternalLink>
        </div>
      </section>
    </div>
  );
}
