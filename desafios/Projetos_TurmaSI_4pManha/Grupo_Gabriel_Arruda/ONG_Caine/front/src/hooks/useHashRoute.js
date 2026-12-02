import { useSyncExternalStore } from 'react';

function subscribe(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getSnapshot() {
  return window.location.hash.replace(/^#/, '') || '/';
}

function getServerSnapshot() {
  return '/';
}

// Roteamento mínimo baseado em hash (#/contato), sem dependências extras.
export function useHashRoute() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
