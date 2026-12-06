// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa criação de doação Pix, validação, cópia e acompanhamento de status.

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreferencesProvider } from '../context/PreferencesContext';
import ComoAjudar from '../pages/ComoAjudar';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Pix Donation Flow on ComoAjudar', () => {
  it('covers paid static Pix fallback and clipboard failure branches', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'navigator',
      { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('clipboard blocked')) } }
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/api/v1/org/info')) {
          return { ok: true, json: async () => ({ pix_key: 'pix-chave@ong.org' }) };
        }
        if (String(url).includes('/status')) {
          return { ok: true, json: async () => ({ status: 'succeeded' }) };
        }
        return {
          ok: true,
          json: async () => ({
            donation_id: 'don-static-paid',
            status: 'succeeded',
            amount_cents: 5000,
            currency: 'brl',
            provider: 'static_pix',
            provider_label: 'Pix Direto',
            fallback_used: true,
            pix_copy_paste: 'STATIC-PIX-CODE',
            qr_image_url: 'http://unsafe.example/qr.png',
            expires_at: null,
          }),
        };
      })
    );

    render(<ComoAjudar />);
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    expect(await screen.findByText(/PIX Direto|Pix Direto/i)).toBeInTheDocument();
    expect(screen.getByText(/Doação confirmada/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR Code Pix/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Copiar código Pix/i }));
    expect(screen.getByRole('button', { name: /Copiar código Pix/i })).toBeInTheDocument();
  });

  it('covers custom amount validation, presets, and copy feedback branches', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'navigator',
      { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } }
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/api/v1/org/info')) {
          return { ok: true, json: async () => ({ pix_key: '' }) };
        }
        return {
          ok: true,
          json: async () => ({
            donation_id: 'don-branches',
            status: 'pending',
            amount_cents: 5000,
            currency: 'brl',
            provider: 'asaas',
            provider_label: 'Asaas Pix',
            pix_copy_paste: 'PIX-COPY-BRANCH',
            qr_image_url: null,
            expires_at: '2030-01-01T00:00:00Z',
          }),
        };
      })
    );

    render(<ComoAjudar />);
    const cpf = screen.getByLabelText(/CPF do doador/i);
    await user.type(cpf, '52998224725');

    const amount = screen.getByLabelText(/Outro valor \(R\$\)/i);
    fireEvent.change(amount, { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/mínimo/i);

    fireEvent.change(amount, { target: { value: '4' } });
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/mínimo/i);

    fireEvent.change(amount, { target: { value: '10001' } });
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/máximo/i);

    fireEvent.change(amount, { target: { value: '50' } });
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));
    expect(await screen.findByLabelText(/Código Pix Copia e Cola/i)).toHaveValue(
      'PIX-COPY-BRANCH'
    );

    await user.click(screen.getByRole('button', { name: /Copiar código Pix/i }));
    expect(await screen.findByRole('button', { name: /Código copiado/i })).toBeInTheDocument();
  });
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
          provider: 'asaas',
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
          provider: 'asaas',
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

  it('falls back to local SVG QR code if Asaas qr_image_url fails to load', async () => {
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
            provider: 'asaas',
            pix_copy_paste: '000201FALLBACKSVG',
            qr_image_url: 'https://qr.asaas.com/broken.png',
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

  it('displays Asaas provider label and renders safe base64 QR image when provider is asaas', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          donation_id: 'don-asaas-1',
          status: 'pending',
          amount_cents: 5000,
          currency: 'brl',
          provider: 'asaas',
          provider_label: 'Asaas Pix',
          fallback_used: false,
          pix_copy_paste: '000201ASAASCODE',
          qr_image_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
        }),
      })
    );

    render(<ComoAjudar />);
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    expect(await screen.findByText(/Asaas Pix/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR Code Pix/i })).toHaveAttribute(
      'src',
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='
    );
    expect(screen.queryByText(/#\/equipe/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar chave Pix/i })).not.toBeInTheDocument();
  });

  it('displays the static_pix fallback without exposing the direct Pix key', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          donation_id: 'don-static-1',
          status: 'pending',
          amount_cents: 5000,
          currency: 'brl',
          provider: 'static_pix',
          provider_label: 'Pix Direto — Chave da ONG',
          fallback_used: true,
          pix_key: 'pix-ong@caine.org.br',
          pix_copy_paste: '000201STATICCODE',
          qr_image_url: null,
        }),
      })
    );

    const { container } = render(<ComoAjudar />);
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    expect(await screen.findByText(/Pix Direto — Chave da ONG/i)).toBeInTheDocument();
    expect(screen.getByText(/#\/equipe/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Chave Pix da ONG/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Copiar chave Pix/i })
    ).not.toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /QR Code Pix/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Código Pix Copia e Cola/i)).toHaveValue('000201STATICCODE');
    await user.click(screen.getByRole('button', { name: /Copiar código Pix/i }));
    expect(writeTextMock).toHaveBeenCalledWith('000201STATICCODE');

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it('rejects donations below R$ 5.00 in the form without calling backend', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ pix_key: '' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<ComoAjudar />);

    const amountInput = screen.getByLabelText(/Outro valor/i);
    expect(amountInput).toHaveAttribute('min', '5');
    await user.clear(amountInput);
    await user.type(amountInput, '4');
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/R\$\s*5,00/i);
    const donationCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/v1/donations/pix')
    );
    expect(donationCalls).toHaveLength(0);
  });

  it('translates backend 422 minimum amount errors into pt-BR, en, and es', async () => {
    const cases = [
      { lang: 'pt-BR', expected: /O valor mínimo da doação é R\$ 5,00\./i },
      { lang: 'en', expected: /Minimum donation amount is R\$ 5\.00\./i },
      { lang: 'es', expected: /El monto mínimo de donación es R\$ 5,00\./i },
    ];

    for (const { lang, expected } of cases) {
      localStorage.setItem('ong-caine-lang', lang);
      const user = userEvent.setup();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(async (url) => {
          if (String(url).includes('/api/v1/donations/pix')) {
            return {
              ok: false,
              status: 422,
              json: async () => ({
                detail: [
                  {
                    type: 'greater_than_equal',
                    loc: ['body', 'amount_cents'],
                    msg: 'Input should be greater than or equal to 500',
                  },
                ],
              }),
            };
          }
          return { ok: true, json: async () => ({ pix_key: '' }) };
        })
      );

      const { unmount } = render(
        <PreferencesProvider>
          <ComoAjudar />
        </PreferencesProvider>
      );

      await user.type(screen.getByPlaceholderText('000.000.000-00'), '52998224725');
      await user.click(
        screen.getByRole('button', {
          name: /(Gerar QR Code Pix|Generate Pix QR Code|Generar QR Code Pix)/i,
        })
      );

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expected);
      unmount();
      vi.unstubAllGlobals();
      localStorage.clear();
    }
  });
});
