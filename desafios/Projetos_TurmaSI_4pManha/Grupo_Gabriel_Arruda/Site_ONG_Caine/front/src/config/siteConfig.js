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
  transparencia: '/transparencia',
  comoAjudar: '/como-ajudar',
  contato: '/contato',
  equipe: '/equipe',
};

export const NAV_ITEMS = [
  { label: 'Início', path: ROUTES.inicio },
  { label: 'Sobre nós', path: ROUTES.sobreNos },
  { label: 'Projetos', path: ROUTES.projetos },
  { label: 'Transparência', path: ROUTES.transparencia },
  { label: 'Como ajudar', path: ROUTES.comoAjudar },
  { label: 'Contato', path: ROUTES.contato },
];

export const SOCIAL = {
  instagram: 'https://www.instagram.com/ongcaine/',
  whatsapp: '',
  facebook: '',
};

export const CONTACT = {
  phone: '',
  email: '',
};

export function getWhatsappUrl(override = '') {
  if (override) return override;
  const digits = SOCIAL.whatsapp.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}
