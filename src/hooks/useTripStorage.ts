import { useCallback, useEffect, useState } from 'react';
import type { DistanceUnit, RoadTrip } from '../types/trip';
import { normalizeStopCategory, normalizeTripCategory } from '../utils/categories';
import { isCacheValid } from '../utils/tripLogic';

const TRIPS_STORAGE_KEY = 'vatsaru_trips_v2';
const ACTIVE_TRIP_KEY = 'vatsaru_active_trip_id_v2';
const UNIT_STORAGE_KEY = 'vatsaru_distance_unit_v2';
const LEGACY_TRIPS_KEYS = ['wayfarer_india_trips_v1', 'vatsaru_trips_v1'];
const LEGACY_ACTIVE_KEYS = ['wayfarer_india_active_trip_id_v1', 'vatsaru_active_trip_id_v1'];

interface StoredState {
  trips: RoadTrip[];
  activeTripId: string | null;
  hasHydratedStarter: boolean;
}

function loadStoredTrips(): StoredState {
  try {
    let raw = window.localStorage.getItem(TRIPS_STORAGE_KEY);
    if (!raw) {
      for (const key of LEGACY_TRIPS_KEYS) {
        const legacy = window.localStorage.getItem(key);
        if (legacy) {
          raw = legacy;
          break;
        }
      }
    }
    let activeId = window.localStorage.getItem(ACTIVE_TRIP_KEY);
    if (!activeId) {
      for (const key of LEGACY_ACTIVE_KEYS) {
        activeId = window.localStorage.getItem(key);
        if (activeId) break;
      }
    }
    if (!raw) {
      return { trips: [], activeTripId: null, hasHydratedStarter: false };
    }
    const decoded = JSON.parse(raw) as unknown;
    const parsed = Array.isArray(decoded)
      ? decoded
      : decoded && typeof decoded === 'object' && Array.isArray((decoded as { trips?: unknown }).trips)
        ? (decoded as { trips: unknown[] }).trips
        : null;
    if (!parsed) {
      return { trips: [], activeTripId: null, hasHydratedStarter: false };
    }
    // Cache timestamps never cause destination deletion. Stale coordinates are
    // retained as itinerary data and marked for place-ID refresh.
    const now = Date.now();
    const cleaned = parsed
      .filter((trip): trip is RoadTrip => Boolean(trip && typeof trip === 'object'))
      .map((trip) => {
        const rawTrip = trip as Partial<RoadTrip>;
        const rawStops = Array.isArray(rawTrip.stops) ? rawTrip.stops : [];
        return {
          ...rawTrip,
          id: typeof rawTrip.id === 'string' && rawTrip.id ? rawTrip.id : `trip_recovered_${now}`,
          name: typeof rawTrip.name === 'string' ? rawTrip.name : 'Recovered Trip',
          subtitle: typeof rawTrip.subtitle === 'string' ? rawTrip.subtitle : '',
          category: normalizeTripCategory(rawTrip.category),
          days: Array.isArray(rawTrip.days) ? rawTrip.days : [],
          stops: rawStops
            .filter((stop): stop is RoadTrip['stops'][number] =>
              Boolean(stop && typeof stop === 'object')
            )
            .map((stop) => {
              const stale = !isCacheValid(stop.cachedAt, now);
              return {
                ...stop,
                category: normalizeStopCategory(stop.category),
                provider:
                  stop.provider === 'geoapify'
                    ? 'geoapify'
                    : stop.placeId
                      ? 'google'
                      : 'legacy',
                providerPlaceId:
                  stop.providerPlaceId ||
                  (stop.provider === 'geoapify' ? stop.placeId : undefined),
                locationStatus: stale
                  ? 'stale'
                  : stop.locationStatus ?? 'resolved',
              };
            }),
          updatedAt: Number.isFinite(rawTrip.updatedAt) ? Number(rawTrip.updatedAt) : now,
          schemaVersion: 2,
        } satisfies RoadTrip;
      });
    const validActive =
      activeId && cleaned.some((t) => t.id === activeId)
        ? activeId
        : cleaned[0]?.id ?? null;

    return {
      trips: cleaned,
      activeTripId: validActive,
      hasHydratedStarter: cleaned.length > 0,
    };
  } catch {
    return { trips: [], activeTripId: null, hasHydratedStarter: false };
  }
}

function loadUnit(): DistanceUnit {
  try {
    const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
    return saved === 'mi' ? 'mi' : 'km';
  } catch {
    return 'km';
  }
}

export function useTripStorage() {
  const [initial] = useState(loadStoredTrips);
  const [trips, setTrips] = useState<RoadTrip[]>(initial.trips);
  const [activeTripId, setActiveTripId] = useState<string | null>(
    initial.activeTripId
  );
  const [unit, setUnit] = useState<DistanceUnit>(loadUnit);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TRIPS_STORAGE_KEY,
        JSON.stringify({ schemaVersion: 2, trips })
      );
    } catch (e) {
      console.error('Failed to persist trips:', e);
    }
  }, [trips]);

  useEffect(() => {
    try {
      if (activeTripId) {
        window.localStorage.setItem(ACTIVE_TRIP_KEY, activeTripId);
      } else {
        window.localStorage.removeItem(ACTIVE_TRIP_KEY);
      }
    } catch (e) {
      console.error('Failed to persist active trip ID:', e);
    }
  }, [activeTripId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, unit);
    } catch (e) {
      console.error('Failed to persist distance unit:', e);
    }
  }, [unit]);

  const activeTrip = trips.find((t) => t.id === activeTripId) ?? trips[0] ?? null;

  const updateActiveTrip = useCallback(
    (updater: (prev: RoadTrip) => RoadTrip) => {
      setTrips((prevTrips) => {
        const targetId = activeTripId ?? prevTrips[0]?.id;
        if (!targetId) return prevTrips;
        return prevTrips.map((t) =>
          t.id === targetId ? { ...updater(t), updatedAt: Date.now() } : t
        );
      });
    },
    [activeTripId]
  );

  const addOrReplaceTrip = useCallback((newTrip: RoadTrip) => {
    setTrips((prev) => {
      const exists = prev.some((t) => t.id === newTrip.id);
      if (exists) {
        return prev.map((t) => (t.id === newTrip.id ? newTrip : t));
      }
      return [newTrip, ...prev];
    });
    setActiveTripId(newTrip.id);
  }, []);

  const deleteTrip = useCallback(
    (tripId: string) => {
      setTrips((prev) => {
        const next = prev.filter((t) => t.id !== tripId);
        if (activeTripId === tripId) {
          setActiveTripId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeTripId]
  );

  return {
    trips,
    activeTrip,
    activeTripId,
    setActiveTripId,
    updateActiveTrip,
    addOrReplaceTrip,
    deleteTrip,
    unit,
    setUnit,
    hasSavedTrips: initial.hasHydratedStarter,
  };
}
