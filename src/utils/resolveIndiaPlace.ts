import { geocode } from '../services/maps/geocoding';

export interface ResolvedIndiaPlace {
  placeId: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
}

const sessionPlaceCache = new Map<string, ResolvedIndiaPlace>();

export async function resolveIndiaPlace(params: {
  textQuery: string;
  fallbackName?: string;
  placesLib?: unknown;
  geocodingLib?: unknown;
}): Promise<ResolvedIndiaPlace | null> {
  const normalizedQuery = params.textQuery.trim();
  if (!normalizedQuery) return null;

  const cacheKey = normalizedQuery.toLowerCase();
  const cached = sessionPlaceCache.get(cacheKey);
  if (cached) return cached;

  const matches = await geocode(normalizedQuery);
  const found = matches[0];
  if (!found) return null;

  const result: ResolvedIndiaPlace = {
    placeId: found.providerPlaceId,
    name: found.name || params.fallbackName || normalizedQuery,
    address: found.address,
    location: found.location,
  };
  sessionPlaceCache.set(cacheKey, result);
  return result;
}
