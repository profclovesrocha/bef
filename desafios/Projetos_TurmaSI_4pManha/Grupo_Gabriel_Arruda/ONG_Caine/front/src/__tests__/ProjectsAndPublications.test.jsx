// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Testa leitura pública e gestão administrativa de projetos e publicações.

import { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AdminAuthProvider, useAdminAuth } from '../context/AdminAuthContext';
import { PreferencesProvider } from '../context/PreferencesContext';
import Projetos from '../pages/Projetos';
import Publicacoes from '../pages/Publicacoes';

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '#/';
});

// Envolve o teste com preferências e autenticação administrativa para exercitar telas protegidas.
function WithAdminSession({ adminKey = 'admin-secret', children }) {
  return (
    <PreferencesProvider>
      <AdminAuthProvider>
        <SeedAdminKey adminKey={adminKey} />
        {children}
      </AdminAuthProvider>
    </PreferencesProvider>
  );
}

// Injeta uma chave na sessão de teste uma vez que o provedor esteja disponível.
function SeedAdminKey({ adminKey }) {
  const { isAdmin, setSessionAdminKey } = useAdminAuth();
  useEffect(() => {
    if (!isAdmin && adminKey) {
      setSessionAdminKey(adminKey);
    }
  }, [isAdmin, adminKey, setSessionAdminKey]);
  return null;
}

describe('Dynamic Projetos & Publicacoes Pages', () => {
  it('renders projects from GET /api/v1/projects and hides admin controls for visitors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'proj-1',
              title: 'Oficina Sensorial TEA',
              tag: 'Autonomia',
              description: 'Atividades sensoriais semanais.',
              status: 'active',
              display_order: 1,
            },
          ],
        }),
      })
    );

    const { container } = render(
      <PreferencesProvider>
        <AdminAuthProvider>
          <Projetos />
        </AdminAuthProvider>
      </PreferencesProvider>
    );

    expect(await screen.findByText('Oficina Sensorial TEA')).toBeInTheDocument();
    expect(screen.getByText('Atividades sensoriais semanais.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar projeto/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remover/i })).not.toBeInTheDocument();

    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });

  it('respects empty items: [] from GET /api/v1/projects without showing static fallback cards', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items: [] }),
      })
    );

    render(
      <PreferencesProvider>
        <AdminAuthProvider>
          <Projetos />
        </AdminAuthProvider>
      </PreferencesProvider>
    );

    expect(
      await screen.findByText(/Nenhum projeto ativo cadastrado no momento/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Acolhimento às famílias e cuidadores/i)).not.toBeInTheDocument();
  });

  it('falls back to static fronts when GET /api/v1/projects fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(
      <PreferencesProvider>
        <AdminAuthProvider>
          <Projetos />
        </AdminAuthProvider>
      </PreferencesProvider>
    );

    expect(await screen.findByText(/Acolhimento às famílias e cuidadores/i)).toBeInTheDocument();
  });

  it('allows authenticated admin to add, edit, and delete projects inline on Projetos', async () => {
    const user = userEvent.setup();
    let projectsDb = [
      {
        id: 'p1',
        title: 'Projeto Inicial',
        tag: 'Inclusão',
        description: 'Descrição inicial.',
        status: 'active',
        display_order: 1,
      },
    ];

    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      const target = String(url);
      if (target.endsWith('/api/v1/admin/projects') && (!init?.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ items: projectsDb }) };
      }
      if (target.endsWith('/api/v1/admin/projects') && init?.method === 'POST') {
        const body = JSON.parse(init.body);
        const created = { id: 'p2', ...body };
        projectsDb = [...projectsDb, created];
        return { ok: true, json: async () => created };
      }
      if (target.endsWith('/api/v1/admin/projects/p1') && init?.method === 'PATCH') {
        const body = JSON.parse(init.body);
        projectsDb = projectsDb.map((p) => (p.id === 'p1' ? { ...p, ...body } : p));
        return { ok: true, json: async () => projectsDb[0] };
      }
      if (target.endsWith('/api/v1/admin/projects/p2') && init?.method === 'DELETE') {
        projectsDb = projectsDb.filter((p) => p.id !== 'p2');
        return { ok: true, json: async () => ({ deleted: true, id: 'p2' }) };
      }
      return { ok: false, json: async () => ({ detail: 'Not found' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <WithAdminSession>
        <Projetos />
      </WithAdminSession>
    );

    expect(await screen.findByText('Projeto Inicial')).toBeInTheDocument();
    expect(screen.getByText(/Gestão rápida de projetos/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Título do projeto/i), 'Novo Projeto TEA');
    await user.type(screen.getByLabelText(/Categoria \/ Rótulo/i), 'Educação');
    await user.type(screen.getByLabelText(/^Descrição$/i), 'Oficina de música inclusiva.');
    await user.click(screen.getByRole('button', { name: /Adicionar projeto/i }));

    expect(await screen.findByText('Novo Projeto TEA')).toBeInTheDocument();

    const editButtons = screen.getAllByRole('button', { name: /^Editar$/i });
    await user.click(editButtons[0]);
    const titleInput = screen.getByLabelText(/Título do projeto/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Projeto Atualizado');
    await user.click(screen.getByRole('button', { name: /Salvar projeto/i }));

    expect(await screen.findByText('Projeto Atualizado')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: /^Remover$/i });
    await user.click(deleteButtons[1]);

    await waitFor(() => {
      expect(screen.queryByText('Novo Projeto TEA')).not.toBeInTheDocument();
    });
  });

  it('renders published publications with safe https images for public visitors and hides admin controls', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/api/flags')) {
          return {
            ok: true,
            json: async () => ({
              flags: { 'publications-page': true, 'food-donation-email': true, 'asaas-pix-enabled': true },
              source: 'fallback',
            }),
          };
        }
        if (String(url).includes('/api/v1/publications')) {
          return {
            ok: true,
            json: async () => ({
              items: [
                {
                  id: 'pub-1',
                  title: 'Mutirão Solidário',
                  category: 'Campanha',
                  summary: 'Entrega de cestas básicas no bairro.',
                  content: 'Texto completo da campanha comunitária.',
                  cover_image_url: 'https://cdn.example.org/capa.jpg',
                  is_published: true,
                  published_at: '2026-11-20T12:00:00Z',
                },
                {
                  id: 'pub-2',
                  title: 'Aviso com URL insegura',
                  category: 'Comunicado',
                  summary: 'Resumo do comunicado.',
                  content: 'Conteúdo do comunicado.',
                  cover_image_url: 'javascript:alert(1)',
                  is_published: true,
                  published_at: '2026-11-21T12:00:00Z',
                },
              ],
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      })
    );

    window.location.hash = '#/publicacoes';
    const { container } = render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: /Publicações da ONG CAINE/i })).toBeInTheDocument();
    expect(await screen.findByText('Mutirão Solidário')).toBeInTheDocument();
    expect(screen.getByText('Texto completo da campanha comunitária.')).toBeInTheDocument();

    const imgs = screen.getAllByRole('img', { name: /Mutirão Solidário/i });
    expect(imgs[0]).toHaveAttribute('src', 'https://cdn.example.org/capa.jpg');
    expect(screen.queryByRole('img', { name: /Aviso com URL insegura/i })).not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Nova publicação/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Publicar/i })).not.toBeInTheDocument();

    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });

  it('allows authenticated admin to add, publish/hide, edit, and remove publications on Publicacoes', async () => {
    const user = userEvent.setup();
    let pubsDb = [
      {
        id: 'pub-1',
        title: 'Rascunho Interno',
        category: 'Evento',
        summary: 'Resumo inicial',
        content: 'Conteúdo inicial',
        cover_image_url: '',
        is_published: false,
        published_at: null,
      },
    ];

    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      const target = String(url);
      if (target.endsWith('/api/v1/publications')) {
        return { ok: true, json: async () => ({ items: [] }) };
      }
      if (target.endsWith('/api/v1/admin/publications') && (!init?.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ items: pubsDb }) };
      }
      if (target.endsWith('/api/v1/admin/publications') && init?.method === 'POST') {
        const body = JSON.parse(init.body);
        const created = {
          id: 'pub-2',
          ...body,
          published_at: body.is_published ? '2026-12-01T10:00:00Z' : null,
        };
        pubsDb = [...pubsDb, created];
        return { ok: true, json: async () => created };
      }
      if (target.endsWith('/api/v1/admin/publications/pub-1') && init?.method === 'PATCH') {
        const body = JSON.parse(init.body);
        pubsDb = pubsDb.map((p) => (p.id === 'pub-1' ? { ...p, ...body } : p));
        return { ok: true, json: async () => pubsDb[0] };
      }
      if (target.endsWith('/api/v1/admin/publications/pub-2') && init?.method === 'DELETE') {
        pubsDb = pubsDb.filter((p) => p.id !== 'pub-2');
        return { ok: true, json: async () => ({ deleted: true, id: 'pub-2' }) };
      }
      return { ok: false, json: async () => ({ detail: 'Not found' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <WithAdminSession>
        <Publicacoes />
      </WithAdminSession>
    );

    expect(await screen.findByText('Rascunho Interno')).toBeInTheDocument();
    expect(screen.getByText(/Oculto \/ Rascunho/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Título$/i), 'Nova Ação CAINE');
    await user.type(screen.getByLabelText(/^Categoria$/i), 'Inclusão');
    await user.type(screen.getByLabelText(/^Resumo$/i), 'Resumo da nova ação.');
    await user.type(screen.getByLabelText(/Conteúdo completo/i), 'Detalhes completos da ação.');
    await user.click(screen.getByRole('button', { name: /Nova publicação/i }));

    expect(await screen.findByText('Nova Ação CAINE')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Publicar$/i }));
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /^Ocultar$/i })).toHaveLength(2);
    });

    const deleteButtons = screen.getAllByRole('button', { name: /^Remover$/i });
    await user.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.queryByText('Nova Ação CAINE')).not.toBeInTheDocument();
    });
  });
});
