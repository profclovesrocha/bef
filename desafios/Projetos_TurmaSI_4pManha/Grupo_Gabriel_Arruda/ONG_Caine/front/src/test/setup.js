// Responsabilidade da pasta: configura o ambiente compartilhado dos testes do front-end.
// Responsabilidade: prepara matchers e APIs de navegador antes dos testes Vitest.

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

if (typeof window !== 'undefined' && !window.scrollTo) {
  window.scrollTo = () => {};
}
if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
}

afterEach(() => {
  cleanup();
});
