import { useState, useEffect } from 'react';
import { loadCharatData } from '../data/charatData';

export interface UseCharatDataReturn {
  loading: boolean;
  error: Error | null;
}

/** Loads CharatData from external gzipped JSON. Call before useCharat. */
export function useCharatData(generatorId: string): UseCharatDataReturn {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadCharatData(generatorId)
      .then((data) => {
        if (!cancelled && data === null) {
          setError(new Error(`Generator "${generatorId}" not found`));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [generatorId]);

  return { loading, error };
}
