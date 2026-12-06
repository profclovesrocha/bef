// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: compõe a marca da ONG em formatos responsivos e acessíveis.

import { usePreferences } from '../hooks/usePreferences';

// LogoMark: Renderiza apenas a marca gráfica do logotipo.
function LogoMark({ ariaLabel }) {
  return (
    <svg
      className="logo__mark"
      viewBox="0 0 48 48"
      role="img"
      aria-label={ariaLabel}
    >
      <circle cx="24" cy="24" r="23" fill="#e8203a" />
      {/* coração branco */}
      <path
        d="M24 41C14 34 8.5 28.5 8.5 22.2 8.5 17.9 11.8 14.8 15.7 14.8c3.1 0 6 1.8 8.3 5 2.3-3.2 5.2-5 8.3-5 3.9 0 7.2 3.1 7.2 7.4C39.5 28.5 34 34 24 41z"
        fill="#ffffff"
      />
      {/* figura adulta */}
      <circle cx="17.5" cy="13.5" r="3.6" fill="#0b2a5b" />
      <path
        d="M14.2 19.5h6.6l1 8.3-2.2.3-.5 8.2h-2.5l-.4-6.5-.4 6.5h-2.5l-.5-8.2-2.2-.3z"
        fill="#0b2a5b"
      />
      {/* figura criança */}
      <circle cx="30.5" cy="17.5" r="3" fill="#1a4a94" />
      <path
        d="M27.7 22.5h5.6l.8 6.2-1.8.3-.4 6.2h-2l-.3-4.8-.3 4.8h-2l-.4-6.2-1.8-.3z"
        fill="#1a4a94"
      />
    </svg>
  );
}

// Logo: Renderiza o logotipo da ONG em versão completa.
export default function Logo() {
  const { t } = usePreferences();

  return (
    <span className="logo">
      <LogoMark ariaLabel={t.logo.markAria} />
      <span className="logo__text">
        <span className="logo__wordmark">
          <span className="logo__ong">ong</span>
          <span className="logo__caine">caine</span>
        </span>
        <span className="logo__tagline">{t.logo.tagline}</span>
      </span>
    </span>
  );
}
