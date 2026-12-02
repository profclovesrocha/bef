import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ComoAjudar from '../pages/ComoAjudar';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Pix Donation Flow on ComoAjudar', () => {
  it('validates CPF and submits Pix donation to backend, rendering QR code and copy-paste', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/v1/org/info')) {
        return {
          ok: true,
          json: async () => ({
            pix_key: 'pix-ong@example.org',
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          donation_id: 'don-123',
          status: 'pending',
          amount_cents: 5000,
          currency: 'brl',
          provider: 'stripe',
          pix_copy_paste: '000201PIXTESTCODE',
          qr_image_url: null,
          expires_at: '2030-01-01T00:00:00Z',
        }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<ComoAjudar />);

    await user.click(screen.getByRole('button', { name: /R\$\s*50/i }));
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.type(screen.getByLabelText(/Nome/i), 'Maria Silva');
    await user.type(screen.getByLabelText(/E-mail/i), 'maria@example.org');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    const donationCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/v1/donations/pix')
    );
    expect(donationCalls).toHaveLength(1);
    const [url, init] = donationCalls[0];
    expect(url).toContain('/api/v1/donations/pix');
    expect(init.method).toBe('POST');
    expect(init.headers['Idempotency-Key']).toBeTruthy();
    expect(JSON.parse(init.body)).toMatchObject({
      amount_cents: 5000,
      donor_cpf: '52998224725',
      donor_name: 'Maria Silva',
      donor_email: 'maria@example.org',
    });

    expect(await screen.findByLabelText(/Código Pix Copia e Cola/i)).toHaveValue(
      '000201PIXTESTCODE'
    );
    expect(screen.getByRole('button', { name: /Copiar código Pix/i })).toBeInTheDocument();

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it('shows accessible validation error when CPF has fewer than 11 digits or invalid check digits', async () => {
    const user = userEvent.setup();
    render(<ComoAjudar />);

    await user.type(screen.getByLabelText(/CPF do doador/i), '123');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/11 dígitos/i);

    const cpfInput = screen.getByLabelText(/CPF do doador/i);
    await user.clear(cpfInput);
    await user.type(cpfInput, '11111111111');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/CPF inválido/i);
  });

  it('formats CPF visually with dots and dash, limits to 11 digits, and sends clean digits on submit', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/v1/org/info')) {
        return { ok: true, json: async () => ({ pix_key: '' }) };
      }
      return {
        ok: true,
        json: async () => ({
          donation_id: 'don-mask',
          status: 'pending',
          amount_cents: 5000,
          currency: 'brl',
          provider: 'stripe',
          pix_copy_paste: '000201PIXMASK',
          qr_image_url: null,
          expires_at: '2030-01-01T00:00:00Z',
        }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<ComoAjudar />);
    const cpfInput = screen.getByLabelText(/CPF do doador/i);

    await user.type(cpfInput, '1234');
    expect(cpfInput).toHaveValue('123.4');

    await user.type(cpfInput, '567');
    expect(cpfInput).toHaveValue('123.456.7');

    await user.type(cpfInput, '8901999');
    expect(cpfInput).toHaveValue('123.456.789-01');
    expect(screen.getByText(/11\/11/)).toBeInTheDocument();

    await user.clear(cpfInput);
    await user.type(cpfInput, '52998224725');
    expect(cpfInput).toHaveValue('529.982.247-25');

    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    const donationCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/v1/donations/pix')
    );
    expect(donationCalls).toHaveLength(1);
    const [, init] = donationCalls[0];
    expect(JSON.parse(init.body).donor_cpf).toBe('52998224725');
  });

  it('does not render the direct Pix key transfer section in the UI', () => {
    render(<ComoAjudar />);

    expect(screen.queryByText(/Ou pague copiando a chave Pix/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Chave Pix para transferência/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar chave Pix/i })).not.toBeInTheDocument();
  });

  it('falls back to local SVG QR code if Stripe qr_image_url fails to load', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/api/v1/org/info')) {
          return { ok: true, json: async () => ({ pix_key: '' }) };
        }
        return {
          ok: true,
          json: async () => ({
            donation_id: 'don-img-err',
            status: 'pending',
            amount_cents: 2000,
            currency: 'brl',
            provider: 'stripe',
            pix_copy_paste: '000201FALLBACKSVG',
            qr_image_url: 'https://qr.stripe.com/broken.png',
          }),
        };
      })
    );

    const { container } = render(<ComoAjudar />);
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    const img = await screen.findByRole('img', { name: /QR Code Pix/i });
    fireEvent.error(img);

    expect(container.querySelector('.ca-pix__qr svg')).toBeInTheDocument();
  });
});
