import { ROUTES } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import '../styles/pages.css';

export default function Projetos() {
  const { t } = usePreferences();
  const copy = t.projetos;

  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="pg-title">{copy.title}</h1>
          <p className="pg-lead">{copy.lead}</p>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          <div className="pg-grid">
            {copy.fronts.map((front) => (
              <article key={front.title} className="pg-card pg-card--soft">
                <p className="eyebrow">{front.tag}</p>
                <h2>{front.title}</h2>
                <p>{front.text}</p>
              </article>
            ))}
          </div>

          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.comoAjudar}`}>
              {copy.btnPix}
            </a>
            <a className="btn btn--red" href={`#${ROUTES.contato}`}>
              {copy.btnVolunteer}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
