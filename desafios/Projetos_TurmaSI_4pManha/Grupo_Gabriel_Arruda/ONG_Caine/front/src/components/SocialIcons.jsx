// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade deste arquivo: fornece ícones SVG decorativos acessíveis para redes sociais.

// InstagramIcon: Renderiza o ícone SVG do Instagram.
export function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none">
      <rect x="3" y="3" width="18" height="18" rx="5.5" stroke="#d61fe6" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.2" stroke="#d61fe6" strokeWidth="2" />
      <circle cx="17.2" cy="6.8" r="1.2" fill="#d61fe6" />
    </svg>
  );
}

// WhatsappIcon: Renderiza o ícone SVG do WhatsApp.
export function WhatsappIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none">
      <path
        d="M12 2.5a9.5 9.5 0 0 0-8.1 14.4L2.5 21.5l4.7-1.3A9.5 9.5 0 1 0 12 2.5z"
        stroke="#25d366"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9 7.5c.3-.5.8-.5 1.1 0l.9 1.7c.2.4.1.8-.2 1.1l-.5.5c.7 1.3 1.7 2.3 3 3l.5-.5c.3-.3.7-.4 1.1-.2l1.7.9c.5.3.5.8 0 1.2-.8.9-1.9 1.2-3 .8-3-1-5.2-3.2-6.2-6.2-.4-1.1 0-2.1.6-2.8z"
        fill="#25d366"
      />
    </svg>
  );
}

// FacebookIcon: Renderiza o ícone SVG do Facebook.
export function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1a4a94" />
      <path
        d="M13.4 21v-7.2h2.4l.4-2.9h-2.8V9.1c0-.8.2-1.4 1.4-1.4h1.5V5.2c-.3 0-1.1-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2H8v2.9h2.4V21h3z"
        fill="#ffffff"
      />
    </svg>
  );
}
