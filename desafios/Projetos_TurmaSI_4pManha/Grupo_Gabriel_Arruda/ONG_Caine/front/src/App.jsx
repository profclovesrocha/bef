// Responsabilidade da pasta: integra páginas, provedores globais e componentes compartilhados da interface.
// Responsabilidade deste arquivo: implementa o componente raiz, resolve a rota atual e monta a estrutura da página.

import { useEffect, useRef } from 'react';
import Footer from './components/Footer';
import Header from './components/Header';
import { ROUTES } from './config/siteConfig';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { FeatureFlagsProvider } from './context/FeatureFlagsContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { useHashRoute } from './hooks/useHashRoute';
import { usePreferences } from './hooks/usePreferences';
import ComoAjudar from './pages/ComoAjudar';
import Contato from './pages/Contato';
import Equipe from './pages/Equipe';
import Inicio from './pages/Inicio';
import Projetos from './pages/Projetos';
import Publicacoes from './pages/Publicacoes';
import SobreNos from './pages/SobreNos';
import Transparencia from './pages/Transparencia';

const PAGES = {
  [ROUTES.inicio]: { Component: Inicio, key: 'inicio' },
  [ROUTES.sobreNos]: { Component: SobreNos, key: 'sobreNos' },
  [ROUTES.projetos]: { Component: Projetos, key: 'projetos' },
  [ROUTES.publicacoes]: { Component: Publicacoes, key: 'publicacoes' },
  [ROUTES.transparencia]: { Component: Transparencia, key: 'transparencia' },
  [ROUTES.comoAjudar]: { Component: ComoAjudar, key: 'comoAjudar' },
  [ROUTES.contato]: { Component: Contato, key: 'contato' },
  [ROUTES.equipe]: { Component: Equipe, key: 'equipe' },
};

// AppShell: Resolve a rota atual, atualiza o título/acessibilidade e renderiza cabeçalho, página e rodapé.
function AppShell() {
  const route = useHashRoute();
  const { t } = usePreferences();
  const currentPath = PAGES[route] ? route : ROUTES.inicio;
  const { Component: Page, key: routeKey } = PAGES[currentPath];
  const pageTitle = t.titles[routeKey] || t.titles.inicio;
  const mainRef = useRef(null);
  const initialRenderRef = useRef(true);

  useEffect(() => {
    document.title = pageTitle;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (initialRenderRef.current) {
      initialRenderRef.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [currentPath, pageTitle]);

  return (
    <>
      <a className="skip-link" href="#conteudo-principal">
        {t.skipLink}
      </a>
      <div className="sr-only" aria-live="polite">
        {pageTitle}
      </div>
      <Header currentPath={currentPath} />
      <main id="conteudo-principal" tabIndex={-1} ref={mainRef}>
        <Page />
      </main>
      <Footer />
    </>
  );
}

// App: Componente raiz que monta os provedores globais e a estrutura principal da página.
export default function App() {
  return (
    <PreferencesProvider>
      <FeatureFlagsProvider>
        <AdminAuthProvider>
          <AppShell />
        </AdminAuthProvider>
      </FeatureFlagsProvider>
    </PreferencesProvider>
  );
}
