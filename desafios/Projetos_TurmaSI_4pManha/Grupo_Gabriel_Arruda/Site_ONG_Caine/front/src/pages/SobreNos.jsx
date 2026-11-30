import { ORG, ROUTES } from '../config/siteConfig';
import '../styles/pages.css';

const PILLARS = [
  {
    title: 'Nossa missão',
    text: 'Acolher crianças e pessoas com deficiência, pessoas com TEA e seus cuidadores em Jaboatão dos Guararapes – PE, promovendo autonomia e participação social.',
  },
  {
    title: 'Nossa visão',
    text: 'Construir uma comunidade acessível e respeitosa, onde cada pessoa possa florescer no seu próprio ritmo e com igualdade de oportunidades.',
  },
  {
    title: 'Compromisso LGPD e Acessibilidade',
    text: 'Tratamos dados com transparência e proteção rigorosa (LGPD), mantendo nossos canais digitais acessíveis para leitores de tela, teclado e neurodiversidade.',
  },
];

export default function SobreNos() {
  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">Quem somos</p>
          <h1 className="pg-title">Sobre a ONG CAINE</h1>
          <p className="pg-lead">
            A CAINE — Centro de Apoio e Integração ({ORG.tagline}) — nasce do desejo de
            caminhar ao lado das famílias, fortalecendo vínculos, escuta qualificada e
            caminhos reais de inclusão em {ORG.location}.
          </p>
          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.projetos}`}>
              Conhecer nossos projetos
            </a>
            <a className="btn btn--red" href={`#${ROUTES.comoAjudar}`}>
              Apoiar a ONG
            </a>
          </div>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          <p className="eyebrow">Nossos valores em prática</p>
          <div className="pg-grid">
            {PILLARS.map((item) => (
              <article key={item.title} className="pg-card">
                <h2>{item.title}</h2>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
