export interface MapCoordinate {
  lat: number;
  lng: number;
}

export interface NormalizedPlace {
  providerPlaceId: string;
  name: string;
  address: string;
  location: MapCoordinate;
  category?: string;
}

export interface NormalizedRouteLeg {
  distanceMeters: number;
  durationMillis: number;
  fromStopId: string;
  toStopId: string;
  geometry?: { type: 'LineString'; coordinates: [number, number][] };
  instructions?: string[];
}

export interface NormalizedRoute {
  distanceMeters: number;
  durationMillis: number;
  geometry: { type: 'LineString'; coordinates: [number, number][] } | null;
  legs: NormalizedRouteLeg[];
}
