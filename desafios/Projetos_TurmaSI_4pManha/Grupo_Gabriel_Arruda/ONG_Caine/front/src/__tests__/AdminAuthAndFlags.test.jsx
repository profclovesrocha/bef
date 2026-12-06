// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa sessão administrativa em memória, flags de execução e métodos do cliente API.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Header from '../components/Header';
import { AdminAuthProvider, useAdminAuth } from '../context/AdminAuthContext';
import { FeatureFlagsProvider, useFeatureFlags } from '../context/FeatureFlagsContext';
import * as api from '../services/api';

// Expõe estado da sessão e controles para testar sua criação e limpeza.
function AuthProbe() {
  const { adminKey, isAdmin, setSessionAdminKey, clearAdminSession } = useAdminAuth();
  return (
    <div>
      <span data-testid="is-admin">{String(isAdmin)}</span>
      <span data-testid="admin-key">{adminKey}</span>
      <button type="button" onClick={() => setSessionAdminKey('  top-secret-key  ')}>
        Set Key
      </button>
      <button type="button" onClick={clearAdminSession}>
        Clear Key
      </button>
    </div>
  );
}

// Expõe flags, origem e carregamento para verificar o provedor de feature flags.
function FlagsProbe() {
  const { flags, loading, source } = useFeatureFlags();
  return (
    <div>
      <span data-testid="flags-loading">{String(loading)}</span>
      <span data-testid="flags-source">{source}</span>
      <span data-testid="flag-pub">{String(flags['publications-page'])}</span>
      <span data-testid="flag-food">{String(flags['food-donation-email'])}</span>
      <span data-testid="flag-asaas">{String(flags['asaas-pix-enabled'])}</span>
    </div>
  );
}

describe('AdminAuthContext, FeatureFlagsContext, and new API client methods', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('stores adminKey only in React memory and never in localStorage or sessionStorage', async () => {
    const user = userEvent.setup();
    render(
      <AdminAuthProvider>
        <AuthProbe />
      </AdminAuthProvider>
    );

    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    expect(screen.getByTestId('admin-key')).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Set Key' }));

    expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
    expect(screen.getByTestId('admin-key')).toHaveTextContent('top-secret-key');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Clear Key' }));
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    expect(screen.getByTestId('admin-key')).toHaveTextContent('');
  });

  it('loads feature flags from GET /api/flags and falls back safely on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          flags: {
            'publications-page': false,
            'food-donation-email': true,
            'asaas-pix-enabled': false,
          },
          source: 'vercel-flags',
        }),
      })
    );

    const { unmount } = render(
      <FeatureFlagsProvider>
        <FlagsProbe />
      </FeatureFlagsProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('flags-source')).toHaveTextContent('vercel-flags');
    });
    expect(screen.getByTestId('flag-pub')).toHaveTextContent('false');
    expect(screen.getByTestId('flag-food')).toHaveTextContent('true');
    expect(screen.getByTestId('flag-asaas')).toHaveTextContent('false');
    unmount();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network down')));
    render(
      <FeatureFlagsProvider>
        <FlagsProbe />
      </FeatureFlagsProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('flags-loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('flags-source')).toHaveTextContent('fallback');
    expect(screen.getByTestId('flag-pub')).toHaveTextContent('true');
    expect(screen.getByTestId('flag-food')).toHaveTextContent('true');
    expect(screen.getByTestId('flag-asaas')).toHaveTextContent('true');
  });

  it('exposes all public and admin API functions with proper methods and X-Admin-Key headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, items: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await api.fetchPublicProjects();
    await api.fetchPublicPublications();
    await api.fetchAdminSystemStatus('k1');
    await api.syncAsaasDonation('d1', 'k1');
    await api.rejectStaticPixDonation('d2', 'k1');
    await api.fetchAdminProjects('k1');
    await api.createAdminProject({ title: 'P1' }, 'k1');
    await api.updateAdminProject('p1', { title: 'P2' }, 'k1');
    await api.deleteAdminProject('p1', 'k1');
    await api.fetchAdminPublications('k1');
    await api.createAdminPublication({ title: 'Pub1' }, 'k1');
    await api.updateAdminPublication('pub1', { is_published: false }, 'k1');
    await api.deleteAdminPublication('pub1', 'k1');

    const calls = fetchMock.mock.calls.map(([url, init]) => ({
      url: String(url),
      method: init?.method || 'GET',
      adminHeader: init?.headers?.['X-Admin-Key'],
    }));

    expect(calls).toEqual([
      { url: '/api/v1/projects', method: 'GET', adminHeader: undefined },
      { url: '/api/v1/publications', method: 'GET', adminHeader: undefined },
      { url: '/api/v1/admin/system-status', method: 'GET', adminHeader: 'k1' },
      { url: '/api/v1/admin/donations/d1/sync', method: 'POST', adminHeader: 'k1' },
      { url: '/api/v1/admin/donations/d2/reject', method: 'PATCH', adminHeader: 'k1' },
      { url: '/api/v1/admin/projects', method: 'GET', adminHeader: 'k1' },
      { url: '/api/v1/admin/projects', method: 'POST', adminHeader: 'k1' },
      { url: '/api/v1/admin/projects/p1', method: 'PATCH', adminHeader: 'k1' },
      { url: '/api/v1/admin/projects/p1', method: 'DELETE', adminHeader: 'k1' },
      { url: '/api/v1/admin/publications', method: 'GET', adminHeader: 'k1' },
      { url: '/api/v1/admin/publications', method: 'POST', adminHeader: 'k1' },
      { url: '/api/v1/admin/publications/pub1', method: 'PATCH', adminHeader: 'k1' },
      { url: '/api/v1/admin/publications/pub1', method: 'DELETE', adminHeader: 'k1' },
    ]);
  });

  it('hides Publicações link in Header when publications-page flag is false and shows it when true', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          flags: {
            'publications-page': false,
            'food-donation-email': true,
            'asaas-pix-enabled': true,
          },
          source: 'vercel-flags',
        }),
      })
    );

    const { unmount } = render(
      <FeatureFlagsProvider>
        <Header currentPath="/" />
      </FeatureFlagsProvider>
    );

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /Publicações/i })).not.toBeInTheDocument();
    });
    unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          flags: {
            'publications-page': true,
            'food-donation-email': true,
            'asaas-pix-enabled': true,
          },
          source: 'vercel-flags',
        }),
      })
    );

    render(
      <FeatureFlagsProvider>
        <Header currentPath="/publicacoes" />
      </FeatureFlagsProvider>
    );

    const pubLink = await screen.findByRole('link', { name: /Publicações/i });
    expect(pubLink).toHaveAttribute('href', '#/publicacoes');
    expect(pubLink).toHaveAttribute('aria-current', 'page');
  });
});
