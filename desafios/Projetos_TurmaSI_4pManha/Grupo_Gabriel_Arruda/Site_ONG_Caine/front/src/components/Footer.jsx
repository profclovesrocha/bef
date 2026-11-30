import { ORG, ROUTES } from '../config/siteConfig';
import '../styles/footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div>
          <p className="footer__name">{ORG.tagline}</p>
          <p className="footer__slogan">{ORG.slogan}</p>
        </div>
        <div className="footer__meta">
          <nav className="footer__links" aria-label="Links institucionais">
            <a href={`#${ROUTES.transparencia}`}>Transparência</a>
            <a href={`#${ROUTES.equipe}`}>Área da equipe</a>
          </nav>
          <p className="footer__location">{ORG.location}</p>
        </div>
      </div>
    </footer>
  );
}
