// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa conteúdo e carregamento das páginas institucionais da ONG.

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NGO Pages: Sobre nos, Projetos, Transparencia & Equipe', () => {
  it('activates Sobre nos and Projetos routes from navigation', async () => {
    window.location.hash = '#/sobre-nos';
    const { container, rerender } = render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /Sobre a ONG CAINE/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sobre nós' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link', { name: 'Doar' })).toHaveLength(2);

    let results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);

    window.location.hash = '#/projetos';
    rerender(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /Projetos e Frentes de Atuação/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projetos' })).toHaveAttribute('aria-current', 'page');

    results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });

  it('loads anonymous transparency summary on #/transparencia', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          total_confirmed_donations: 3,
          total_confirmed_cents: 15000,
          currency: 'brl',
        }),
      })
    );

    window.location.hash = '#/transparencia';
    const { container } = render(<App />);

    expect(await screen.findByText(/R\$\s*150,00/)).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });

  it('authenticates team on #/equipe with X-Admin-Key and confirms static Pix', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      if (String(url).includes('/api/v1/admin/messages')) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: 'm1',
                category: 'alimentos',
                sender_name: 'Ana',
                sender_contact_masked: 'an***@example.org',
                message: 'Cesta basica',
                created_at: '2026-11-28T10:00:00Z',
              },
            ],
          }),
        };
      }
      if (String(url).includes('/api/v1/admin/donations/d1/confirm') && init?.method === 'PATCH') {
        return {
          ok: true,
          json: async () => ({ donation_id: 'd1', status: 'succeeded' }),
        };
      }
      if (String(url).includes('/api/v1/admin/donations')) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: 'd1',
                amount_cents: 5000,
                currency: 'brl',
                provider: 'static_pix',
                status: 'pending',
                donor_name: 'Carlos',
                donor_doc_masked: '***.***.***-25',
                created_at: '2026-11-28T10:00:00Z',
              },
            ],
          }),
        };
      }
      return { ok: false, json: async () => ({ detail: 'Not found' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    window.location.hash = '#/equipe';
    render(<App />);

    await user.type(screen.getByLabelText(/Chave de acesso da equipe/i), 'secret-admin-key');
    await user.click(screen.getByRole('button', { name: /Entrar no painel/i }));

    expect(await screen.findByText('an***@example.org')).toBeInTheDocument();
    expect(screen.getByText(/\*\*\*\.\*\*\*\.\*\*\*-25/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirmar Pix/i }));
    expect(await screen.findByText(/succeeded/i)).toBeInTheDocument();
  });
});
