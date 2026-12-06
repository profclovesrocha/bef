// Responsabilidade da pasta: encapsula comportamentos reutilizáveis baseados em hooks React.
// Responsabilidade: define contexto e hook para ler preferências compartilhadas da interface.

import { createContext, useContext } from 'react';
import { TRANSLATIONS } from '../i18n/translations';

export const FONT_SCALES = [85, 100, 115, 130];
export const DEFAULT_FONT_SCALE = 100;

export const PreferencesContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  language: 'pt-BR',
  setLanguage: () => {},
  fontScale: DEFAULT_FONT_SCALE,
  increaseFontScale: () => {},
  decreaseFontScale: () => {},
  resetFontScale: () => {},
  canIncreaseFont: true,
  canDecreaseFont: true,
  t: TRANSLATIONS['pt-BR'],
});

// Retorna o contexto atual de tema, idioma, escala tipográfica, traduções e ações de preferência.
export function usePreferences() {
  return useContext(PreferencesContext);
}
