// Responsabilidade da pasta: gerencia estados compartilhados por meio de React Context.
// Responsabilidade deste arquivo: carrega, compartilha e persiste tema, idioma e escala de fonte.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_FONT_SCALE,
  FONT_SCALES,
  PreferencesContext,
} from '../hooks/usePreferences';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations';

const THEME_KEY = 'ong-caine-theme';
const LANG_KEY = 'ong-caine-lang';
const FONT_SCALE_KEY = 'ong-caine-font-scale';

// Recupera tema válido do armazenamento, preferência do sistema ou tema claro como padrão.
function readStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access failures
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

// Recupera um idioma suportado do armazenamento ou usa português do Brasil como padrão.
function readStoredLanguage() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && SUPPORTED_LANGUAGES.includes(saved)) return saved;
  } catch {
    // Ignore storage access failures
  }
  return 'pt-BR';
}

// Recupera uma escala de fonte permitida ou retorna a escala padrão.
function readStoredFontScale() {
  try {
    const raw = Number.parseInt(localStorage.getItem(FONT_SCALE_KEY) || '', 10);
    if (FONT_SCALES.includes(raw)) return raw;
  } catch {
    // Ignore storage access failures
  }
  return DEFAULT_FONT_SCALE;
}

// Compartilha preferências com a interface, sincronizando estado, documento e armazenamento local.
export function PreferencesProvider({ children }) {
  const [theme, setTheme] = useState(readStoredTheme);
  const [language, setLanguageState] = useState(readStoredLanguage);
  const [fontScale, setFontScale] = useState(readStoredFontScale);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // Ignore storage failures
    }
  }, [language]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
    try {
      localStorage.setItem(FONT_SCALE_KEY, String(fontScale));
    } catch {
      // Ignore storage failures
    }
  }, [fontScale]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setLanguage = useCallback((next) => {
    if (SUPPORTED_LANGUAGES.includes(next)) {
      setLanguageState(next);
    }
  }, []);

  const increaseFontScale = useCallback(() => {
    setFontScale((prev) => {
      const idx = FONT_SCALES.indexOf(prev);
      if (idx === -1) return DEFAULT_FONT_SCALE;
      return FONT_SCALES[Math.min(idx + 1, FONT_SCALES.length - 1)];
    });
  }, []);

  const decreaseFontScale = useCallback(() => {
    setFontScale((prev) => {
      const idx = FONT_SCALES.indexOf(prev);
      if (idx === -1) return DEFAULT_FONT_SCALE;
      return FONT_SCALES[Math.max(idx - 1, 0)];
    });
  }, []);

  const resetFontScale = useCallback(() => {
    setFontScale(DEFAULT_FONT_SCALE);
  }, []);

  const value = useMemo(() => {
    const idx = FONT_SCALES.indexOf(fontScale);
    return {
      theme,
      toggleTheme,
      language,
      setLanguage,
      fontScale,
      increaseFontScale,
      decreaseFontScale,
      resetFontScale,
      canIncreaseFont: idx < FONT_SCALES.length - 1,
      canDecreaseFont: idx > 0,
      t: TRANSLATIONS[language] || TRANSLATIONS['pt-BR'],
    };
  }, [
    theme,
    toggleTheme,
    language,
    setLanguage,
    fontScale,
    increaseFontScale,
    decreaseFontScale,
    resetFontScale,
  ]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
