export type DistanceUnit = 'mi' | 'km';

export type TripCategory =
  | 'nature'
  | 'fort-heritage'
  | 'wildlife'
  | 'coastal'
  | 'mountain'
  | 'spiritual';

export type StopCategory =
  | 'nature-waterfall'
  | 'scenic-overlook'
  | 'fort-heritage'
  | 'wildlife-safari'
  | 'trailhead'
  | 'temple-spiritual'
  | 'coastal-beach'
  | 'food-coffee'
  | 'overnight';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface TripDay {
  id: string;
  dayNumber: number;
  title: string;
  subtitle: string;
}

export interface RoadTripStop {
  id: string;
  dayId: string;
  placeId: string;
  name: string;
  address: string;
  location: LatLngPoint;
  category: StopCategory;
  scenicNotes: string;
  bestTime: string;
  cachedAt: number;
  locationStatus?: 'resolved' | 'stale' | 'unresolved';
  resolutionError?: string;
  resolvedAt?: number;
  provider?: 'geoapify' | 'google' | 'legacy';
  providerPlaceId?: string;
}

export interface RouteLegSummary {
  legIndex: number;
  fromStopId: string;
  toStopId: string;
  distanceMeters: number;
  durationMillis: number;
}

export interface RoadTrip {
  id: string;
  name: string;
  subtitle: string;
  category: TripCategory;
  days: TripDay[];
  stops: RoadTripStop[];
  updatedAt: number;
  schemaVersion?: 2;
}

export interface DaySummary {
  dayId: string;
  stopCount: number;
  driveDurationMillis: number;
  driveDistanceMeters: number;
}

export interface TripSummary {
  totalStops: number;
  totalDays: number;
  totalDurationMillis: number;
  totalDistanceMeters: number;
  byDay: Record<string, DaySummary>;
}

export interface StarterStopSpec {
  dayIndex: number;
  searchQuery: string;
  category: StopCategory;
  bestTime: string;
  scenicNotes: string;
}

export interface StarterTripTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: TripCategory;
  days: Array<{
    title: string;
    subtitle: string;
  }>;
  stops: StarterStopSpec[];
}
