// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa validação, consentimento e envio do formulário de contato.

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import Contato from '../pages/Contato';

describe('Contato Form & LGPD Consent', () => {
  it('requires LGPD consent and submits contact message to API', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/v1/org/info')) {
        return {
          ok: true,
          json: async () => ({
            instagram_url: 'https://www.instagram.com/ongcaine/',
            whatsapp_url: 'https://wa.me/5581999990000',
            facebook_url: '',
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          message_id: 'msg-1',
          category: 'alimentos',
          status: 'received',
        }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<Contato />);

    expect(await screen.findByRole('link', { name: /Conversar no WhatsApp/i })).toHaveAttribute(
      'href',
      'https://wa.me/5581999990000'
    );

    await user.selectOptions(screen.getByLabelText(/Assunto/i), 'alimentos');
    await user.type(screen.getByLabelText(/Seu nome/i), 'Lucas Pereira');
    await user.type(screen.getByLabelText(/E-mail ou WhatsApp/i), 'lucas@example.org');
    await user.type(
      screen.getByRole('textbox', { name: /^Mensagem$/i }),
      'Quero combinar a entrega de alimentos nao pereciveis.'
    );
    await user.click(screen.getByRole('button', { name: /Enviar mensagem/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/consentimento/i);
    const contactCallsBefore = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/v1/contact')
    );
    expect(contactCallsBefore).toHaveLength(0);

    await user.click(screen.getByLabelText(/Concordo com o uso dos meus dados/i));
    await user.click(screen.getByRole('button', { name: /Enviar mensagem/i }));

    const contactCallsAfter = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/v1/contact')
    );
    expect(contactCallsAfter).toHaveLength(1);
    expect(await screen.findByText(/Mensagem recebida com sucesso/i)).toBeInTheDocument();

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('links directly to official Instagram, WhatsApp, and Facebook channels with no public email', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<Contato />);

    expect(screen.getByRole('link', { name: /Acessar Instagram/i })).toHaveAttribute(
      'href',
      'https://www.instagram.com/ongcaine/'
    );
    expect(screen.getByRole('link', { name: /Conversar no WhatsApp/i })).toHaveAttribute(
      'href',
      'https://wa.me/5581983223220'
    );
    expect(screen.getByRole('link', { name: /Acessar Facebook/i })).toHaveAttribute(
      'href',
      'https://www.facebook.com/ongcaineoficial'
    );
    expect(screen.getByText(/\+55 81 98322-3220/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /mailto:/i })).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
