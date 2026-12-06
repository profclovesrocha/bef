// Responsabilidade da pasta: gerencia estados compartilhados por meio de React Context.
// Responsabilidade: mantém chave administrativa em memória e expõe ações de sessão.

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AdminAuthContext = createContext({
  adminKey: '',
  isAdmin: false,
  setSessionAdminKey: () => {},
  clearAdminSession: () => {},
});

/**
 * In-memory administrative session provider (never persisted to Web Storage).
 */
// Fornece a sessão administrativa aos componentes descendentes sem persistir a chave no navegador.
export function AdminAuthProvider({ children }) {
  const [adminKey, setAdminKey] = useState('');

  const setSessionAdminKey = useCallback((rawKey) => {
    const trimmed = typeof rawKey === 'string' ? rawKey.trim() : '';
    setAdminKey(trimmed);
  }, []);

  const clearAdminSession = useCallback(() => {
    setAdminKey('');
  }, []);

  const value = useMemo(
    () => ({
      adminKey,
      isAdmin: Boolean(adminKey),
      setSessionAdminKey,
      clearAdminSession,
    }),
    [adminKey, setSessionAdminKey, clearAdminSession]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

// Retorna o contexto de autenticação administrativa para o componente chamador.
// eslint-disable-next-line react-refresh/only-export-components
export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
