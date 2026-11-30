import { useEffect, useRef, useState } from 'react';
import Logo from './Logo';
import { NAV_ITEMS, ROUTES } from '../config/siteConfig';
import '../styles/header.css';

export default function Header({ currentPath }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="header">
      <div className="header__inner">
        <a
          className="header__brand"
          href={`#${ROUTES.inicio}`}
          aria-label="ONG CAINE — Página inicial"
          onClick={closeMenu}
        >
          <Logo />
        </a>

        <button
          ref={toggleRef}
          type="button"
          className="header__toggle"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuOpen}
          aria-controls="menu-principal"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <div
          id="menu-principal"
          className={`header__menu${menuOpen ? ' is-open' : ''}`}
        >
          <nav className="header__nav" aria-label="Navegação principal">
            <ul>
              {NAV_ITEMS.map((item) => {
                const isCurrent = item.path === currentPath;
                if (!item.path) {
                  return (
                    <li key={item.label}>
                      <span className="nav-link is-disabled" aria-disabled="true">
                        {item.label}
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={item.label}>
                    <a
                      className={`nav-link${isCurrent ? ' is-active' : ''}`}
                      href={`#${item.path}`}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <a
            className="btn btn--navy header__cta"
            href={`#${ROUTES.comoAjudar}`}
            onClick={closeMenu}
          >
            Apoie a ONG
          </a>
        </div>
      </div>
    </header>
  );
}
