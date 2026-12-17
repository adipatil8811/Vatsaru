import { useCallback, useRef, useState } from 'react';
import type { RoadTrip, RoadTripStop, StarterTripTemplate } from '../types/trip';
import {
  buildInsightsContextKey,
  normalizeGeneratedTemplate,
  type GenerateTripInput,
  type PredictedStop,
  type TripInsightsResult,
} from '../utils/aiHelpers';

const INSIGHTS_STORAGE_KEY = 'vatsaru_ai_insights_v1';
const MAX_STORED_INSIGHTS = 30;

function readStoredInsightsCache(): Map<string, TripInsightsResult> {
  const map = new Map<string, TripInsightsResult>();
  try {
    const raw = window.localStorage.getItem(INSIGHTS_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v === 'object') {
          map.set(k, v as TripInsightsResult);
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return map;
}

function writeStoredInsightsCache(cache: Map<string, TripInsightsResult>) {
  try {
    const entries = Array.from(cache.entries()).slice(-MAX_STORED_INSIGHTS);
    window.localStorage.setItem(
      INSIGHTS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage write errors
  }
}

export function useVatsaruAI() {
  const [insights, setInsights] = useState<TripInsightsResult | null>(null);
  const [insightsKey, setInsightsKey] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const [isGeneratingTrip, setIsGeneratingTrip] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const insightsAbortRef = useRef<AbortController | null>(null);
  const predictAbortRef = useRef<AbortController | null>(null);
  const insightsCacheRef = useRef<Map<string, TripInsightsResult> | null>(null);
  const predictCacheRef = useRef<Map<string, PredictedStop[]>>(new Map());

  const getInsightsCache = () => {
    if (!insightsCacheRef.current) {
      insightsCacheRef.current = readStoredInsightsCache();
    }
    return insightsCacheRef.current;
  };

  const fetchTripInsights = useCallback(
    async (
      trip: RoadTrip,
      selectedStop: RoadTripStop | null,
      forceRefresh = false
    ) => {
      const nextKey = buildInsightsContextKey(trip, selectedStop?.id ?? null);
      if (!nextKey) return;

      const cache = getInsightsCache();
      if (!forceRefresh) {
        const cached = cache.get(nextKey);
        if (cached) {
          setInsights(cached);
          setInsightsKey(nextKey);
          setInsightsError(null);
          return;
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsAnalyzing(false);
        setInsightsError(
          'Offline mode: showing saved trip notes. AI route suggestions resume once reconnected.'
        );
        return;
      }

      insightsAbortRef.current?.abort();
      const controller = new AbortController();
      insightsAbortRef.current = controller;

      setIsAnalyzing(true);
      setInsightsError(null);

      try {
        const res = await fetch('/api/ai/trip-insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            forceRefresh,
            tripName: trip.name,
            tripCategory: trip.category,
            selectedStop: selectedStop
              ? {
                  name: selectedStop.name,
                  category: selectedStop.category,
                  address: selectedStop.address,
                  scenicNotes: selectedStop.scenicNotes,
                }
              : null,
            stops: trip.stops.map((s) => ({
              name: s.name,
              category: s.category,
              address: s.address,
              bestTime: s.bestTime,
              scenicNotes: s.scenicNotes,
            })),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Could not generate insights.');
        }

        const typed = data as TripInsightsResult;
        cache.set(nextKey, typed);
        writeStoredInsightsCache(cache);
        setInsights(typed);
        setInsightsKey(nextKey);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setInsightsError(
          err instanceof Error
            ? err.message
            : 'Unable to analyze your route right now.'
        );
      } finally {
        if (insightsAbortRef.current === controller) {
          setIsAnalyzing(false);
        }
      }
    },
    []
  );

  const predictNextStops = useCallback(
    async (params: {
      prefix: string;
      trip: RoadTrip | null;
      targetDayTitle?: string;
    }): Promise<PredictedStop[]> => {
      const trimmed = params.prefix.trim();
      if (trimmed.length < 2) return [];

      const stops = params.trip?.stops ?? [];
      const lastStop = stops[stops.length - 1];
      const lastStopContext = lastStop
        ? `${lastStop.name} (${lastStop.address})`
        : '';
      const predCacheKey = `${trimmed.toLowerCase()}::${
        params.trip?.category ?? 'nature'
      }::${lastStopContext}`;

      const cachedPreds = predictCacheRef.current.get(predCacheKey);
      if (cachedPreds) {
        return cachedPreds;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return [];
      }

      predictAbortRef.current?.abort();
      const controller = new AbortController();
      predictAbortRef.current = controller;

      try {
        const res = await fetch('/api/ai/predict-stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prefix: trimmed,
            tripName: params.trip?.name ?? 'India Road Trip',
            tripCategory: params.trip?.category ?? 'nature',
            targetDayTitle: params.targetDayTitle ?? '',
            existingStopNames: stops.map((s) => s.name),
            lastStopContext,
          }),
        });

        if (!res.ok) return [];
        const data = await res.json();
        const result = Array.isArray(data?.predictions)
          ? (data.predictions as PredictedStop[])
          : [];
        if (result.length > 0) {
          predictCacheRef.current.set(predCacheKey, result);
        }
        return result;
      } catch {
        return [];
      }
    },
    []
  );

  const generateFullTrip = useCallback(
    async (
      input: GenerateTripInput
    ): Promise<{ template: StarterTripTemplate; travelerGuess: string } | null> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setGenerateError(
          'You are currently offline. Reconnect to generate a new AI itinerary.'
        );
        return null;
      }

      setIsGeneratingTrip(true);
      setGenerateError(null);

      try {
        const res = await fetch('/api/ai/generate-trip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Could not generate road trip.');
        }

        const template = normalizeGeneratedTemplate(data?.template);
        if (!template) {
          throw new Error('AI returned an empty route. Try refining your prompt.');
        }

        return {
          template,
          travelerGuess:
            typeof data?.travelerGuess === 'string' ? data.travelerGuess : '',
        };
      } catch (err: unknown) {
        setGenerateError(
          err instanceof Error
            ? err.message
            : 'Unable to build an AI trip right now.'
        );
        return null;
      } finally {
        setIsGeneratingTrip(false);
      }
    },
    []
  );

  return {
    insights,
    insightsKey,
    isAnalyzing,
    insightsError,
    fetchTripInsights,
    predictNextStops,
    generateFullTrip,
    isGeneratingTrip,
    generateError,
    clearGenerateError: () => setGenerateError(null),
  };
}
