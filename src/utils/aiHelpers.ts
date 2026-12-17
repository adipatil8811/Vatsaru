import type {
  RoadTrip,
  StarterTripTemplate,
  StopCategory,
  TripCategory,
} from '../types/trip';
import { normalizeStopCategory, normalizeTripCategory } from './categories';

export interface TravelerGuess {
  intentTitle: string;
  persona: string;
  reasoning: string;
  vibeTags: string[];
  tips: string[];
}

export interface SuggestedPoint {
  name: string;
  searchQuery: string;
  category: StopCategory;
  bestTime: string;
  scenicNotes: string;
  whyItFits: string;
}

export interface TripInsightsResult {
  travelerGuess: TravelerGuess;
  suggestedStops: SuggestedPoint[];
}

export interface PredictedStop {
  displayName: string;
  searchQuery: string;
  category: StopCategory;
  reason: string;
  bestTime: string;
}

export type TripPace = 'relaxed' | 'balanced' | 'packed';
export type TravelerGroup = 'solo' | 'couple' | 'family' | 'friends';

export interface GenerateTripInput {
  prompt: string;
  startCity: string;
  daysCount: number;
  category: TripCategory | 'auto';
  pace: TripPace;
  travelers: TravelerGroup;
}

export function buildInsightsContextKey(
  trip: RoadTrip | null,
  selectedStopId: string | null
): string {
  if (!trip || trip.stops.length === 0) return '';
  const stopsKey = trip.stops
    .map((s) => `${s.id}:${s.placeId}:${s.category}`)
    .join('|');
  return `${trip.id}#${trip.category}#sel=${selectedStopId ?? 'none'}#${stopsKey}`;
}

export function validateGenerateTripInput(input: GenerateTripInput): {
  valid: boolean;
  error?: string;
  normalizedDays: number;
} {
  const prompt = input.prompt.trim();
  const startCity = input.startCity.trim();
  if (!prompt && !startCity) {
    return {
      valid: false,
      error: 'Describe your trip idea or enter a starting city in India.',
      normalizedDays: 2,
    };
  }
  const normalizedDays = Number.isFinite(input.daysCount)
    ? Math.max(1, Math.min(6, Math.round(input.daysCount)))
    : 2;

  return { valid: true, normalizedDays };
}

export function normalizeGeneratedTemplate(
  raw: Partial<StarterTripTemplate> | null | undefined
): StarterTripTemplate | null {
  if (!raw || !Array.isArray(raw.stops) || raw.stops.length === 0) {
    return null;
  }

  const days =
    Array.isArray(raw.days) && raw.days.length > 0
      ? raw.days.map((d, idx) => ({
          title: (d?.title ?? '').trim() || `Day ${idx + 1} Drive`,
          subtitle: (d?.subtitle ?? '').trim(),
        }))
      : [{ title: 'Day 1 Scenic Drive', subtitle: '' }];

  const stops = raw.stops
    .filter((s) => typeof s?.searchQuery === 'string' && s.searchQuery.trim().length > 0)
    .map((s) => ({
      dayIndex: Math.max(0, Math.min(days.length - 1, Math.round(Number(s.dayIndex) || 0))),
      searchQuery: s.searchQuery.trim(),
      category: normalizeStopCategory(s.category),
      bestTime: (s.bestTime ?? '').trim(),
      scenicNotes: (s.scenicNotes ?? '').trim(),
    }));

  if (stops.length === 0) return null;

  return {
    id: (raw.id ?? '').trim() || `ai_trip_${Date.now()}`,
    name: (raw.name ?? '').trim() || 'Vatsaru AI India Route',
    subtitle: (raw.subtitle ?? '').trim(),
    category: normalizeTripCategory(raw.category),
    days,
    stops,
  };
}
