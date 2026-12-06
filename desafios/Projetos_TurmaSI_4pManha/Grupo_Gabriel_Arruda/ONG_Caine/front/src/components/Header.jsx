// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: navegação responsiva, idioma, tema e indicação da rota ativa.

import { useEffect, useRef, useState } from 'react';
import Logo from './Logo';
import { NAV_ITEMS, ROUTES } from '../config/siteConfig';
import { useFeatureFlags } from '../context/FeatureFlagsContext';
import { usePreferences } from '../hooks/usePreferences';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import '../styles/header.css';

// ThemeIcon: Renderiza o ícone correspondente ao tema atual.
function ThemeIcon({ isDark }) {
  if (isDark) {
    return (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

// Header: Renderiza navegação, tema, idioma e menu responsivo; recebe a rota atual.
export default function Header({ currentPath }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);
  const {
    theme,
    toggleTheme,
    language,
    setLanguage,
    fontScale,
    increaseFontScale,
    decreaseFontScale,
    resetFontScale,
    canIncreaseFont,
    canDecreaseFont,
    t,
  } = usePreferences();
  const { flags } = useFeatureFlags();

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.flag || flags[item.flag] !== false
  );

// closeMenu: Fecha o menu móvel.
  const closeMenu = () => setMenuOpen(false);
  const isDark = theme === 'dark';
  const utility = t.header.utility;

  useEffect(() => {
    if (!menuOpen) return undefined;
// handleKeyDown: Recebe um evento de teclado e fecha o menu ao pressionar Escape.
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
      <div className="header__utility" role="region" aria-label={utility.toolbarAria}>
        <div className="header__utility-inner">
          <div className="header__pref-group" role="group" aria-label={utility.fontGroupAria}>
            <button
              type="button"
              className="header__pref-btn"
              aria-label={`A- ${utility.fontDecrease}`}
              onClick={decreaseFontScale}
              disabled={!canDecreaseFont}
            >
              A-
            </button>
            <button
              type="button"
              className="header__pref-btn"
              aria-label={`A ${utility.fontReset}`}
              onClick={resetFontScale}
            >
              A
            </button>
            <button
              type="button"
              className="header__pref-btn"
              aria-label={`A+ ${utility.fontIncrease}`}
              onClick={increaseFontScale}
              disabled={!canIncreaseFont}
            >
              A+
            </button>
            <span className="header__pref-scale" aria-live="polite">
              {fontScale}%
            </span>
          </div>

          <button
            type="button"
            className="header__pref-btn"
            aria-pressed={isDark}
            aria-label={isDark ? utility.themeToLight : utility.themeToDark}
            onClick={toggleTheme}
          >
            <ThemeIcon isDark={isDark} />
            <span>{isDark ? utility.themeLightText : utility.themeDarkText}</span>
          </button>

          <label className="header__lang-label" htmlFor="site-language-select">
            <span>{utility.languageLabel}</span>
            <select
              id="site-language-select"
              className="header__lang-select"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.short} — {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="header__inner">
        <a
          className="header__brand"
          href={`#${ROUTES.inicio}`}
          onClick={closeMenu}
        >
          <Logo />
        </a>

        <button
          ref={toggleRef}
          type="button"
          className="header__toggle"
          aria-label={menuOpen ? t.header.closeMenu : t.header.openMenu}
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
          <nav className="header__nav" aria-label={t.header.navAria}>
            <ul>
              {visibleNavItems.map((item) => {
                const isCurrent = item.path === currentPath;
                const label = t.header.nav[item.key] || item.label;
                if (!item.path) {
                  return (
                    <li key={item.key}>
                      <span className="nav-link is-disabled" aria-disabled="true">
                        {label}
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={item.key}>
                    <a
                      className={`nav-link${isCurrent ? ' is-active' : ''}`}
                      href={`#${item.path}`}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      {label}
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
            {t.header.cta}
          </a>
        </div>
      </div>
    </header>
  );
}
