import type { MapCoordinate, NormalizedPlace, NormalizedRoute } from './mapTypes';

const cache = new Map<string, unknown>();

async function requestJson(path: string, params: Record<string, string>): Promise<unknown> {
  const key = `${path}?${new URLSearchParams(params).toString()}`;
  if (cache.has(key)) return cache.get(key);
  const response = await fetch(`/api/maps${path}${key.includes('?') ? '' : ''}?${new URLSearchParams(params)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    const error = new Error(body?.error || `Location service returned HTTP ${response.status}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  const payload = await response.json();
  cache.set(key, payload);
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
  return payload;
}

export async function autocomplete(text: string, signal?: AbortSignal): Promise<NormalizedPlace[]> {
  const response = await fetch(`/api/maps/autocomplete?${new URLSearchParams({
    text,
    limit: '8',
  })}`, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    const error = new Error(body?.error || `Location search failed (${response.status})`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  const payload = await response.json() as {
    features?: Array<{
      properties?: {
        place_id?: string;
        name?: string;
        formatted?: string;
        address_line1?: string;
        categories?: string[];
      };
      geometry?: { coordinates?: [number, number] };
    }>;
    results?: Array<{
      place_id?: string;
      name?: string;
      formatted?: string;
      address_line1?: string;
      lat?: number;
      lon?: number;
      category?: string;
    }>;
  };
  const features = (payload.features ?? []).filter((feature) => {
      const coordinates = feature.geometry?.coordinates;
      return Array.isArray(coordinates) && coordinates.length >= 2;
    }).map((feature) => ({
      providerPlaceId: String(feature.properties?.place_id || ''),
      name: feature.properties?.name || feature.properties?.address_line1 || 'Unknown place',
      address: feature.properties?.formatted || '',
      location: {
        lat: Number(feature.geometry?.coordinates?.[1]),
        lng: Number(feature.geometry?.coordinates?.[0]),
      },
      category: feature.properties?.categories?.[0],
    }));
  if (features.length > 0) return features;
  return (payload.results ?? [])
    .filter((result) => Number.isFinite(result.lat) && Number.isFinite(result.lon))
    .map((result) => ({
      providerPlaceId: String(result.place_id || ''),
      name: result.name || result.address_line1 || 'Unknown place',
      address: result.formatted || '',
      location: { lat: Number(result.lat), lng: Number(result.lon) },
      category: result.category,
    }));
}

export async function geocode(text: string): Promise<NormalizedPlace[]> {
  const payload = await requestJson('/geocode', { text, limit: '5' }) as {
    features?: Array<{
      properties?: { place_id?: string; name?: string; formatted?: string; categories?: string[] };
      geometry?: { coordinates?: [number, number] };
    }>;
    results?: Array<{
      place_id?: string;
      name?: string;
      formatted?: string;
      category?: string;
      lat?: number;
      lon?: number;
    }>;
  };
  const features = (payload.features ?? []).map((feature) => ({
    providerPlaceId: String(feature.properties?.place_id || ''),
    name: feature.properties?.name || 'Unknown place',
    address: feature.properties?.formatted || '',
    location: {
      lat: Number(feature.geometry?.coordinates?.[1]),
      lng: Number(feature.geometry?.coordinates?.[0]),
    },
    category: feature.properties?.categories?.[0],
  }));
  if (features.length > 0) return features;
  return (payload.results ?? [])
    .filter((result) => Number.isFinite(result.lat) && Number.isFinite(result.lon))
    .map((result) => ({
      providerPlaceId: String(result.place_id || ''),
      name: result.name || 'Unknown place',
      address: result.formatted || '',
      location: { lat: Number(result.lat), lng: Number(result.lon) },
      category: result.category,
    }));
}

export async function reverseGeocode(location: MapCoordinate): Promise<NormalizedPlace | null> {
  const payload = await requestJson('/reverse', {
    lat: String(location.lat),
    lon: String(location.lng),
  }) as {
    features?: Array<{
      properties?: { place_id?: string; name?: string; formatted?: string; categories?: string[] };
      geometry?: { coordinates?: [number, number] };
    }>;
  };
  const feature = payload.features?.[0];
  if (!feature?.geometry?.coordinates) return null;
  return {
    providerPlaceId: String(feature.properties?.place_id || ''),
    name: feature.properties?.name || feature.properties?.formatted || 'Selected location',
    address: feature.properties?.formatted || '',
    location: {
      lat: Number(feature.geometry.coordinates[1]),
      lng: Number(feature.geometry.coordinates[0]),
    },
    category: feature.properties?.categories?.[0],
  };
}

export async function searchPlaces(
  categories: string[],
  location: MapCoordinate,
  radiusMeters = 25_000
): Promise<NormalizedPlace[]> {
  const payload = await requestJson('/places', {
    categories: categories.join(','),
    lat: String(location.lat),
    lon: String(location.lng),
    radius: String(radiusMeters),
    limit: '20',
  }) as {
    features?: Array<{
      properties?: { place_id?: string; name?: string; formatted?: string; categories?: string[] };
      geometry?: { coordinates?: [number, number] };
    }>;
  };
  return (payload.features ?? [])
    .filter((feature) => feature.geometry?.coordinates)
    .map((feature) => ({
      providerPlaceId: String(feature.properties?.place_id || ''),
      name: feature.properties?.name || 'Unnamed place',
      address: feature.properties?.formatted || '',
      location: {
        lat: Number(feature.geometry?.coordinates?.[1]),
        lng: Number(feature.geometry?.coordinates?.[0]),
      },
      category: feature.properties?.categories?.[0],
    }));
}

export async function calculateRoute(
  waypoints: MapCoordinate[],
  mode: 'drive' | 'motorcycle' | 'scooter' | 'bicycle' | 'walk'
): Promise<NormalizedRoute | null> {
  if (waypoints.length < 2) return null;
  const payload = await requestJson('/routing', {
    waypoints: JSON.stringify(waypoints.map((point) => [point.lng, point.lat])),
    mode,
  }) as {
    features?: Array<{
      properties?: {
        distance?: number;
        time?: number;
        legs?: Array<{ distance?: number; time?: number; steps?: unknown[] }>;
      };
      geometry?: { type: 'LineString'; coordinates: [number, number][] };
    }>;
  };
  const feature = payload.features?.[0];
  if (!feature) return null;
  const legs = feature.properties?.legs ?? [];
  return {
    distanceMeters: Number(feature.properties?.distance ?? 0),
    durationMillis: Math.round(Number(feature.properties?.time ?? 0) * 1000),
    geometry: feature.geometry ?? null,
    legs: legs.map((leg, index) => ({
      distanceMeters: Number(leg.distance ?? 0),
      durationMillis: Math.round(Number(leg.time ?? 0) * 1000),
      fromStopId: '',
      toStopId: '',
      instructions: [],
    })),
  };
}
