// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Responsabilidade deste arquivo: verifica contraste WCAG, foco/teclado e proteções da interface.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import PixDonationCard from '../components/PixDonationCard';
import SocialCard from '../components/SocialCard';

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

describe('Accessibility, Focus Management & Frontend Security', () => {
  it('enforces WCAG AA (>= 4.5:1) contrast on red and magenta button tokens', () => {
    const css = fs.readFileSync(path.join(stylesDir, 'global.css'), 'utf-8');
    const redMatch = css.match(/--red:\s*(#[0-9a-fA-F]{6})/);
    const magentaMatch = css.match(/--magenta:\s*(#[0-9a-fA-F]{6})/);
    expect(redMatch).toBeTruthy();
    expect(magentaMatch).toBeTruthy();
    expect(contrastRatio(redMatch[1], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(magentaMatch[1], '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('provides skip link to main landmark and closes mobile menu on Escape', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/';
    render(<App />);

    const skipLink = screen.getByRole('link', { name: /Pular para o conteúdo principal/i });
    expect(skipLink).toHaveAttribute('href', '#conteudo-principal');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo-principal');

    const toggle = screen.getByRole('button', { name: /Abrir menu/i });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('rejects untrusted qr_image_url and falls back to local SVG QR code', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          donation_id: 'don-sec',
          status: 'pending',
          amount_cents: 2000,
          currency: 'brl',
          provider: 'asaas',
          pix_copy_paste: '000201SAFEPIX',
          qr_image_url: 'https://evil.example.com/tracker.png',
        }),
      })
    );

    render(<PixDonationCard />);
    await user.type(screen.getByLabelText(/CPF do doador/i), '52998224725');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    await screen.findByLabelText(/Código Pix Copia e Cola/i);
    expect(screen.queryByRole('img', { name: /QR Code Pix/i })).not.toHaveAttribute(
      'src',
      'https://evil.example.com/tracker.png'
    );
    vi.unstubAllGlobals();
  });

  it('marks invalid CPF input with aria-invalid and aria-describedby', async () => {
    const user = userEvent.setup();
    render(<PixDonationCard />);

    const cpfInput = screen.getByLabelText(/CPF do doador/i);
    await user.type(cpfInput, '123');
    await user.click(screen.getByRole('button', { name: /Gerar QR Code Pix/i }));

    const alert = await screen.findByRole('alert');
    expect(cpfInput).toHaveAttribute('aria-invalid', 'true');
    expect(cpfInput.getAttribute('aria-describedby')).toContain(alert.id);
  });

  it('renders non-interactive status badge on SocialCard when link is not configured', () => {
    render(
      <SocialCard
        icon={<span>WA</span>}
        title="WhatsApp"
        description="Contato"
        buttonLabel="Conversar no WhatsApp"
        variant="green"
        href=""
      />
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/Canal em atualização/i)).toBeInTheDocument();
  });
});
