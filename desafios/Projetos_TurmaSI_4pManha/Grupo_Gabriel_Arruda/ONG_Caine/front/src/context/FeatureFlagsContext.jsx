// Responsabilidade da pasta: gerencia estados compartilhados por meio de React Context.
// Responsabilidade: consulta feature flags e compartilha valores e estado de carregamento.

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_FEATURE_FLAGS, fetchFeatureFlags } from '../services/api';

const FeatureFlagsContext = createContext({
  flags: DEFAULT_FEATURE_FLAGS,
  loading: false,
  source: 'fallback',
});

/**
 * Consulta flags de execução em /api/flags e usa valores padrão se a consulta falhar.
 */
// Carrega flags de execução com valores padrão e disponibiliza os resultados à árvore React.
export function FeatureFlagsProvider({ children }) {
  const [flags, setFlags] = useState(DEFAULT_FEATURE_FLAGS);
  const [source, setSource] = useState('fallback');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchFeatureFlags()
      .then((result) => {
        if (!active) return;
        setFlags(result.flags);
        setSource(result.source);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      flags,
      loading,
      source,
    }),
    [flags, loading, source]
  );

  return <FeatureFlagsContext.Provider value={value}>{children}</FeatureFlagsContext.Provider>;
}

// Retorna as flags, a origem dos dados e o estado de carregamento do contexto atual.
// eslint-disable-next-line react-refresh/only-export-components
export function useFeatureFlags() {
  return useContext(FeatureFlagsContext);
}
