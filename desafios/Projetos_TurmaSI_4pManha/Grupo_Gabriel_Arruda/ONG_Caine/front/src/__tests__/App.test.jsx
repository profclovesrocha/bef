// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa a composição global, a navegação e as rotas principais da aplicação.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import App from '../App';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontRoot = path.resolve(__dirname, '../..');

describe('Frontend Entry Point & Navigation', () => {
  it('mounts React root in front/index.html instead of static prototype', () => {
    const html = fs.readFileSync(path.join(frontRoot, 'index.html'), 'utf-8');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('src="/src/main.jsx"');
  });

  it('renders Inicio page by default with accessible landmarks', async () => {
    window.location.hash = '#/';
    const { container } = render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /toda pessoa merece espaço/i })
    ).toBeInTheDocument();

    const results = await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });

  it('navigates via hash route to Como ajudar and Contato', () => {
    window.location.hash = '#/como-ajudar';
    const { rerender } = render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /como ajudar/i })
    ).toBeInTheDocument();

    window.location.hash = '#/contato';
    rerender(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /vamos conversar\?/i })
    ).toBeInTheDocument();
  });
});
