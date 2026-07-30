import React from 'react';
import { readOperationalCache, writeOperationalCache } from '@/db/operationalCacheDb';

/**
 * Like useState, but the value survives app restarts via operationalCacheDb.
 * The initial render always uses defaultValue -- the persisted value (if any)
 * overwrites it once the async read completes, so writes are held back until
 * then to avoid clobbering a real saved value with the transient default.
 *
 * shouldPersist lets a caller exclude certain values from being written (e.g.
 * a transient drill-down state that shouldn't be what a cold start restores
 * into) -- wrap it in useCallback at the call site so its identity is stable
 * across renders, otherwise the write effect re-runs (harmlessly, but
 * needlessly) on every render.
 */
export function usePersistedState<T>(
  cacheKey: string,
  defaultValue: T,
  shouldPersist?: (value: T) => boolean,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = React.useState<T>(defaultValue);
  const hydratedRef = React.useRef(false);

  React.useEffect(() => {
    let mounted = true;
    hydratedRef.current = false;

    readOperationalCache<T>(cacheKey).then((cached) => {
      if (mounted && cached !== null) {
        setValue(cached);
      }
      hydratedRef.current = true;
    });

    return () => {
      mounted = false;
    };
  }, [cacheKey]);

  React.useEffect(() => {
    if (!hydratedRef.current) {
      return;
    }
    if (shouldPersist && !shouldPersist(value)) {
      return;
    }
    void writeOperationalCache(cacheKey, value);
  }, [cacheKey, value, shouldPersist]);

  return [value, setValue];
}
