// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa persistência de preferências, traduções e acessibilidade tipográfica.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stylesDir = path.resolve(__dirname, '../styles');

// Converte cor hexadecimal sRGB em luminância relativa conforme a fórmula WCAG.
function relativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const nums = [0, 2, 4].map((idx) => {
    const c = Number.parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
}

// Calcula a razão entre luminâncias para conferir o contraste mínimo acessível.
function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const [bright, dark] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (bright + 0.05) / (dark + 0.05);
}

describe('Theme, Language & Font Scale Controls', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.lang = 'pt-BR';
    document.documentElement.style.fontSize = '';
    window.location.hash = '#/';
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.lang = 'pt-BR';
    document.documentElement.style.fontSize = '';
  });

  it('toggles between light and dark theme, persists preference, and stays WCAG AA accessible', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const themeButton = screen.getByRole('button', { name: /ativar modo escuro/i });
    expect(themeButton).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.theme).toBe('light');

    await user.click(themeButton);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('ong-caine-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /ativar modo claro/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: /ativar modo claro/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('ong-caine-theme')).toBe('light');
  });

  it('enforces WCAG AA (>= 4.5:1) contrast on dark theme surface and text tokens', () => {
    const css = fs.readFileSync(path.join(stylesDir, 'global.css'), 'utf-8');
    const darkBlockMatch = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\}/);
    expect(darkBlockMatch).toBeTruthy();
    const darkBlock = darkBlockMatch[1];

    const surface = darkBlock.match(/--surface:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const heading = darkBlock.match(/--heading:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const text = darkBlock.match(/--text:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const muted = darkBlock.match(/--text-muted:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const alertText = darkBlock.match(/--alert-text:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(surface).toBeTruthy();
    expect(heading).toBeTruthy();
    expect(text).toBeTruthy();
    expect(muted).toBeTruthy();
    expect(alertText).toBeTruthy();

    expect(contrastRatio(heading, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(muted, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(alertText, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('switches language between pt-BR, en, and es, updating UI, lang attribute, and title', async () => {
    const user = userEvent.setup();
    render(<App />);

    const langSelect = screen.getByLabelText(/idioma/i);
    expect(langSelect).toHaveValue('pt-BR');
    expect(screen.getByRole('link', { name: 'Doar' })).toBeInTheDocument();

    await user.selectOptions(langSelect, 'en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('ong-caine-lang')).toBe('en');
    expect(
      screen.getByRole('heading', { level: 1, name: /every person deserves space to/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How to help' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Donate' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/language/i), 'es');
    expect(document.documentElement.lang).toBe('es');
    expect(localStorage.getItem('ong-caine-lang')).toBe('es');
    expect(
      screen.getByRole('heading', { level: 1, name: /toda persona merece espacio para/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cómo ayudar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Donar' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/idioma/i), 'pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(
      screen.getByRole('heading', { level: 1, name: /toda pessoa merece espaço/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Doar' })).toBeInTheDocument();
  });

  it('increases, resets, and decreases site font scale within safe bounds', async () => {
    const user = userEvent.setup();
    render(<App />);

    const decreaseBtn = screen.getByRole('button', { name: /diminuir tamanho da fonte/i });
    const resetBtn = screen.getByRole('button', { name: /restaurar tamanho padrão da fonte/i });
    const increaseBtn = screen.getByRole('button', { name: /aumentar tamanho da fonte/i });

    expect(document.documentElement.style.fontSize).toBe('100%');

    await user.click(increaseBtn);
    expect(document.documentElement.style.fontSize).toBe('115%');
    expect(localStorage.getItem('ong-caine-font-scale')).toBe('115');

    await user.click(increaseBtn);
    expect(document.documentElement.style.fontSize).toBe('130%');
    expect(increaseBtn).toBeDisabled();

    await user.click(resetBtn);
    expect(document.documentElement.style.fontSize).toBe('100%');
    expect(localStorage.getItem('ong-caine-font-scale')).toBe('100');

    await user.click(decreaseBtn);
    expect(document.documentElement.style.fontSize).toBe('85%');
    expect(decreaseBtn).toBeDisabled();
    expect(localStorage.getItem('ong-caine-font-scale')).toBe('85');
  });
});
