import { useCallback, useEffect, useRef, useState } from 'react';
import { autocomplete } from '../services/maps/geocoding';
import type { NormalizedPlace } from '../services/maps/mapTypes';

export type UseAutocompleteSuggestionsReturn = {
  suggestions: NormalizedPlace[];
  isLoading: boolean;
  error: Error | null;
  retry: () => void;
  resetSession: () => void;
};

export function useAutocompleteSuggestions(
  inputString: string
): UseAutocompleteSuggestionsReturn {
  const [suggestions, setSuggestions] = useState<NormalizedPlace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef('');

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);
  const resetSession = useCallback(() => {
    controllerRef.current?.abort();
    setSuggestions([]);
    setError(null);
  }, []);

  useEffect(() => {
    const trimmed = inputString.trim();
    if (trimmed.length < 2) {
      controllerRef.current?.abort();
      setSuggestions([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed.toLowerCase()}::${retryCount}`;
    if (lastRequestRef.current === requestKey) return;

    let active = true;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    lastRequestRef.current = requestKey;
    setIsLoading(true);
    setError(null);

    const timer = window.setTimeout(() => {
      void autocomplete(trimmed, controller.signal)
        .then((places) => {
          if (!active) return;
          setSuggestions(places);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
          setSuggestions([]);
          setIsLoading(false);
          setError(err instanceof Error ? err : new Error(String(err)));
        });
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (!controller.signal.aborted) controller.abort();
    };
  }, [inputString, retryCount]);

  return { suggestions, isLoading, error, retry, resetSession };
}
