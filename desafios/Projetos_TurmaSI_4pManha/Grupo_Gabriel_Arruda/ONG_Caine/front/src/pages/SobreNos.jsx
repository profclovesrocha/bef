// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade deste arquivo: apresenta a missão e os valores institucionais da ONG.

import { ROUTES } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import '../styles/pages.css';

// Renderiza textos traduzidos sobre a organização e atalhos para projetos e formas de apoio.
export default function SobreNos() {
  const { t } = usePreferences();
  const copy = t.sobreNos;

  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="pg-title">{copy.title}</h1>
          <p className="pg-lead">{copy.lead}</p>
          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.projetos}`}>
              {copy.btnProjects}
            </a>
            <a className="btn btn--red" href={`#${ROUTES.comoAjudar}`}>
              {copy.btnSupport}
            </a>
          </div>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          <p className="eyebrow">{copy.valuesEyebrow}</p>
          <div className="pg-grid">
            {copy.pillars.map((item) => (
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
