// Responsabilidade da pasta: centraliza configurações estáticas e constantes da interface.
// Responsabilidade: reúne rotas, navegação e canais institucionais padrão.

// Configuração central do site da ONG CAINE.
// Canais dinâmicos podem ser complementados via GET /api/v1/org/info.

export const ORG = {
  name: 'ONG CAINE',
  tagline: 'ONG CAINE | PCD E TEA',
  slogan: 'Inclusão, acolhimento e oportunidades.',
  location: 'Jaboatão dos Guararapes – PE',
};

export const ROUTES = {
  inicio: '/',
  sobreNos: '/sobre-nos',
  projetos: '/projetos',
  publicacoes: '/publicacoes',
  transparencia: '/transparencia',
  comoAjudar: '/como-ajudar',
  contato: '/contato',
  equipe: '/equipe',
};

export const NAV_ITEMS = [
  { key: 'inicio', label: 'Início', path: ROUTES.inicio },
  { key: 'sobreNos', label: 'Sobre nós', path: ROUTES.sobreNos },
  { key: 'projetos', label: 'Projetos', path: ROUTES.projetos },
  {
    key: 'publicacoes',
    label: 'Publicações',
    path: ROUTES.publicacoes,
    flag: 'publications-page',
  },
  { key: 'transparencia', label: 'Transparência', path: ROUTES.transparencia },
  { key: 'comoAjudar', label: 'Como ajudar', path: ROUTES.comoAjudar },
  { key: 'contato', label: 'Contato', path: ROUTES.contato },
];

export const SOCIAL = {
  instagram: 'https://www.instagram.com/ongcaine/',
  whatsapp: '5581983223220',
  facebook: 'https://www.facebook.com/ongcaineoficial',
};

export const CONTACT = {
  phone: '+55 81 98322-3220',
  email: '',
};

// Prioriza uma URL de WhatsApp recebida da API; sem ela, monta o link wa.me do número configurado.
export function getWhatsappUrl(override = '') {
  if (override) return override;
  const digits = SOCIAL.whatsapp.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}
