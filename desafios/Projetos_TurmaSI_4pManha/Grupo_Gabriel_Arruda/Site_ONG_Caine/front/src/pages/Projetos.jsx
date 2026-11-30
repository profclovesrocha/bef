import { ROUTES } from '../config/siteConfig';
import '../styles/pages.css';

const FRONTS = [
  {
    title: 'Acolhimento às famílias e cuidadores',
    tag: 'Escuta e orientação',
    text: 'Rodas de conversa, encaminhamento solidário e apoio contínuo a mães, pais e cuidadores de pessoas com deficiência e TEA.',
  },
  {
    title: 'Desenvolvimento e autonomia',
    tag: 'Atividades inclusivas',
    text: 'Ações educativas e oficinas pensadas para estimular habilidades sociais, expressão e convivência segura no próprio tempo.',
  },
  {
    title: 'Rede solidária de alimentos',
    tag: 'Segurança alimentar',
    text: 'Arrecadação e distribuição de cestas básicas e itens essenciais para famílias acompanhadas pela ONG.',
  },
];

export default function Projetos() {
  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">Nossa atuação</p>
          <h1 className="pg-title">Projetos e Frentes de Atuação</h1>
          <p className="pg-lead">
            Cada frente da ONG CAINE une cuidado humano, participação comunitária e
            transparência para gerar impacto duradouro às famílias atendidas.
          </p>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          <div className="pg-grid">
            {FRONTS.map((front) => (
              <article key={front.title} className="pg-card pg-card--soft">
                <p className="eyebrow">{front.tag}</p>
                <h2>{front.title}</h2>
                <p>{front.text}</p>
              </article>
            ))}
          </div>

          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.comoAjudar}`}>
              Contribuir via Pix
            </a>
            <a className="btn btn--red" href={`#${ROUTES.contato}`}>
              Ser voluntário ou parceiro
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
