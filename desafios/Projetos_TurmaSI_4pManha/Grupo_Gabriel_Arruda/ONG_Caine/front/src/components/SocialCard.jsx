import { usePreferences } from '../hooks/usePreferences';

export default function SocialCard({ icon, title, description, buttonLabel, variant, href }) {
  const { t } = usePreferences();
  const hasLink = Boolean(href);

  return (
    <article className="social-card">
      <span className="social-card__icon">{icon}</span>
      <h3 className="social-card__title">{title}</h3>
      <p className="social-card__text">{description}</p>
      {hasLink ? (
        <a
          className={`btn btn--${variant} btn--block`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {buttonLabel}
        </a>
      ) : (
        <span className="social-card__soon">{t.socialCard.soon}</span>
      )}
    </article>
  );
}
