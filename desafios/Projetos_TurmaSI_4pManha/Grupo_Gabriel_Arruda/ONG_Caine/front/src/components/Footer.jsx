// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: exibe identidade institucional, contatos e atalhos de navegação.

import { CONTACT, ROUTES, SOCIAL, getWhatsappUrl } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import '../styles/footer.css';

// Footer: Renderiza o rodapé com informações institucionais e links da ONG.
export default function Footer() {
  const { t } = usePreferences();
  const whatsappUrl = getWhatsappUrl();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div>
          <p className="footer__name">{t.footer.tagline}</p>
          <p className="footer__slogan">{t.footer.slogan}</p>
          <p className="footer__location">
            {t.footer.location}
            {CONTACT.phone ? ` · WhatsApp: ${CONTACT.phone}` : ''}
          </p>
        </div>
        <div className="footer__meta">
          <nav className="footer__links" aria-label={t.footer.linksAria}>
            <a href={`#${ROUTES.transparencia}`}>{t.footer.transparency}</a>
            <a href={`#${ROUTES.equipe}`}>{t.footer.teamArea}</a>
            <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
            <a href={SOCIAL.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
