import { useEffect, useRef } from 'react';
import Footer from './components/Footer';
import Header from './components/Header';
import { ROUTES } from './config/siteConfig';
import { useHashRoute } from './hooks/useHashRoute';
import ComoAjudar from './pages/ComoAjudar';
import Contato from './pages/Contato';
import Equipe from './pages/Equipe';
import Inicio from './pages/Inicio';
import Projetos from './pages/Projetos';
import SobreNos from './pages/SobreNos';
import Transparencia from './pages/Transparencia';

const PAGES = {
  [ROUTES.inicio]: Inicio,
  [ROUTES.sobreNos]: SobreNos,
  [ROUTES.projetos]: Projetos,
  [ROUTES.transparencia]: Transparencia,
  [ROUTES.comoAjudar]: ComoAjudar,
  [ROUTES.contato]: Contato,
  [ROUTES.equipe]: Equipe,
};

const PAGE_TITLES = {
  [ROUTES.inicio]: 'ONG CAINE — Inclusão, acolhimento e oportunidades',
  [ROUTES.sobreNos]: 'Sobre nós — ONG CAINE',
  [ROUTES.projetos]: 'Projetos — ONG CAINE',
  [ROUTES.transparencia]: 'Transparência — ONG CAINE',
  [ROUTES.comoAjudar]: 'Como ajudar — ONG CAINE',
  [ROUTES.contato]: 'Contato — ONG CAINE',
  [ROUTES.equipe]: 'Painel da Equipe — ONG CAINE',
};

export default function App() {
  const route = useHashRoute();
  const currentPath = PAGES[route] ? route : ROUTES.inicio;
  const Page = PAGES[currentPath];
  const pageTitle = PAGE_TITLES[currentPath] || PAGE_TITLES[ROUTES.inicio];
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
        Pular para o conteúdo principal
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
