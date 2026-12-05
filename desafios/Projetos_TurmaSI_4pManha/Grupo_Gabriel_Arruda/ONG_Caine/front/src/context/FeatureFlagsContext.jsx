import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_FEATURE_FLAGS, fetchFeatureFlags } from '../services/api';

const FeatureFlagsContext = createContext({
  flags: DEFAULT_FEATURE_FLAGS,
  loading: false,
  source: 'fallback',
});

/**
 * Provides runtime feature flags from /api/flags with safe defaults.
 */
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

// eslint-disable-next-line react-refresh/only-export-components
export function useFeatureFlags() {
  return useContext(FeatureFlagsContext);
}
