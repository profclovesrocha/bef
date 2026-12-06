// Responsabilidade da pasta: encapsula comportamentos reutilizáveis baseados em hooks React.
// Responsabilidade: adapta mudanças no hash da URL ao mecanismo de assinatura do React.

import { useSyncExternalStore } from 'react';

// Inscreve o consumidor em mudanças de rota e devolve a função que remove o listener.
function subscribe(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

// Retorna o hash atual sem o caractere #, usando a rota raiz quando não houver hash.
function getSnapshot() {
  return window.location.hash.replace(/^#/, '') || '/';
}

// Fornece a rota raiz como valor inicial durante renderização no servidor.
function getServerSnapshot() {
  return '/';
}

// Expõe a rota atual e atualiza os componentes quando o hash da URL muda.
export function useHashRoute() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
