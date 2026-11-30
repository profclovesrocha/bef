import PixDonationCard from '../components/PixDonationCard';
import { ROUTES } from '../config/siteConfig';
import '../styles/como-ajudar.css';

const STEPS = [
  {
    title: 'Escolha como ajudar',
    text: 'Alimentos ou uma contribuição em dinheiro via Pix: cada gesto importa.',
  },
  {
    title: 'Gere seu Pix ou fale com a equipe',
    text: 'Doe direto pelo QR Code Pix ou combine a entrega dos alimentos.',
  },
  {
    title: 'Acompanhe a confirmação',
    text: 'Assim que o pagamento for compensado, o status é atualizado automaticamente.',
  },
];

export default function ComoAjudar() {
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
            <span className="eyebrow">Solidariedade que acolhe</span>
          </p>
          <h1 className="ca-hero__title">Como ajudar</h1>
          <p className="ca-hero__subtitle">
            Sua doação se transforma em cuidado e inclusão.
          </p>
          <p className="ca-hero__text">
            A ONG CAINE aceita doações de alimentos e contribuições financeiras via Pix.
            Com o seu apoio, fortalecemos o acolhimento às pessoas com deficiência, pessoas
            com TEA e seus cuidadores.
          </p>
          <button
            type="button"
            className="btn btn--navy"
            onClick={() => scrollToSection('formas-de-contribuir')}
          >
            Conheça as formas de doar
          </button>
        </div>
      </section>

      <section className="ca-ways" id="formas-de-contribuir">
        <div className="container">
          <p className="eyebrow">Formas de contribuir</p>
          <h2 className="ca-section-title">Duas formas de fazer a diferença</h2>
          <p className="ca-section-subtitle">
            Escolha como você pode apoiar a ONG CAINE.
          </p>

          <div className="ca-cards">
            <article className="ca-card ca-card--food">
              <span className="ca-card__number">01</span>
              <h3 className="ca-card__title">Doações de alimentos</h3>
              <p className="ca-card__text">
                Doe alimentos e ajude a fortalecer a rede de solidariedade e apoio às
                famílias.
              </p>
              <p className="ca-card__label">Antes de doar</p>
              <p className="ca-card__hint">
                Consulte a equipe sobre os itens necessários e combine como realizar a
                entrega.
              </p>
              <a className="btn btn--red" href={`#${ROUTES.contato}`}>
                Quero doar alimentos
              </a>
            </article>

            <article className="ca-card ca-card--money">
              <span className="ca-card__number">02</span>
              <h3 className="ca-card__title">Doações em dinheiro (Pix)</h3>
              <p className="ca-card__text">
                Contribuições financeiras via Pix apoiam diretamente a continuidade do
                nosso trabalho.
              </p>
              <p className="ca-card__label">Como contribuir</p>
              <p className="ca-card__hint">
                Gere o QR Code Pix abaixo ou utilize o código Copia e Cola oficial.
              </p>
              <button
                type="button"
                className="btn btn--blue"
                onClick={() => scrollToSection('doar-pix')}
              >
                Doar com Pix agora
              </button>
            </article>
          </div>
        </div>
      </section>

      <PixDonationCard />

      <section className="ca-steps">
        <div className="container">
          <div className="ca-steps__head">
            <p className="eyebrow">Doe com carinho e segurança</p>
            <h2 className="ca-section-title">Como fazer sua doação</h2>
          </div>

          <ol className="ca-steps__list">
            {STEPS.map((step, index) => (
              <li key={step.title} className="ca-step">
                <span className="ca-step__number">{index + 1}</span>
                <h3 className="ca-step__title">{step.title}</h3>
                <p className="ca-step__text">{step.text}</p>
              </li>
            ))}
          </ol>

          <p className="ca-steps__note">
            Para sua segurança, confirme sempre os dados e as orientações diretamente
            com a ONG.
          </p>
        </div>
      </section>

      <section className="ca-cta">
        <div className="container ca-cta__inner">
          <div>
            <h2 className="ca-cta__title">Juntos, fazemos o cuidado continuar.</h2>
            <p className="ca-cta__text">
              Seu apoio fortalece a inclusão e o acolhimento de pessoas com deficiência,
              pessoas com TEA e seus cuidadores.
            </p>
          </div>
          <a className="btn btn--red" href={`#${ROUTES.contato}`}>
            Entre em contato
          </a>
        </div>
      </section>
    </>
  );
}
