import type {
  DaySummary,
  DistanceUnit,
  RoadTrip,
  RoadTripStop,
  RouteLegSummary,
  TripDay,
  TripSummary,
} from '../types/trip';
import {
  normalizeStopCategory,
  normalizeTripCategory,
  STOP_CATEGORY_META,
  TRIP_CATEGORY_META,
} from './categories';

export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const DAY_ACCENT_COLORS = [
  '#0f766e', // Day 1: Alpine Pine
  '#0369a1', // Day 2: Pacific Blue
  '#b45309', // Day 3: Canyon Ochre
  '#6d28d9', // Day 4: Dusk Violet
  '#be123c', // Day 5: Sunset Crimson
  '#15803d', // Day 6: Forest Moss
];

export function getDayAccentColor(dayIndex: number): string {
  return DAY_ACCENT_COLORS[Math.max(0, dayIndex) % DAY_ACCENT_COLORS.length];
}

export function isCacheValid(cachedAt: number, nowMs: number = Date.now()): boolean {
  if (!Number.isFinite(cachedAt) || cachedAt <= 0) return false;
  return nowMs - cachedAt < THIRTY_DAYS_MS;
}

/**
 * Reorders stops cleanly within the ordered stops array.
 * Keeps the moved stop's dayId unless targetDayId is provided.
 */
export function reorderStops(
  stops: RoadTripStop[],
  fromIndex: number,
  toIndex: number,
  targetDayId?: string
): RoadTripStop[] {
  if (
    fromIndex < 0 ||
    fromIndex >= stops.length ||
    toIndex < 0 ||
    toIndex >= stops.length
  ) {
    return stops;
  }
  if (fromIndex === toIndex && (!targetDayId || stops[fromIndex].dayId === targetDayId)) {
    return stops;
  }

  const next = [...stops];
  const [moved] = next.splice(fromIndex, 1);
  const updatedMoved: RoadTripStop = targetDayId
    ? { ...moved, dayId: targetDayId }
    : moved;
  next.splice(toIndex, 0, updatedMoved);
  return next;
}

/**
 * Normalizes stops so all stops belonging to Day 1 precede Day 2, etc.,
 * while preserving relative order inside each day.
 */
export function normalizeStopsByDayOrder(
  stops: RoadTripStop[],
  days: TripDay[]
): RoadTripStop[] {
  const dayRank: Record<string, number> = {};
  days.forEach((d, idx) => {
    dayRank[d.id] = idx;
  });

  return [...stops].sort((a, b) => {
    const rankA = dayRank[a.dayId] ?? Number.MAX_SAFE_INTEGER;
    const rankB = dayRank[b.dayId] ?? Number.MAX_SAFE_INTEGER;
    return rankA - rankB;
  });
}

/**
 * Moves a stop to a specific day (optionally at a specific position within that day)
 * and keeps global stop ordering consistent with day order.
 */
export function moveStopToDay(
  stops: RoadTripStop[],
  days: TripDay[],
  stopId: string,
  targetDayId: string,
  targetIndexInDay?: number
): RoadTripStop[] {
  const current = stops.find((s) => s.id === stopId);
  if (!current) return stops;

  const remaining = stops.filter((s) => s.id !== stopId);
  const updatedStop: RoadTripStop = { ...current, dayId: targetDayId };

  const result: RoadTripStop[] = [];
  let inserted = false;

  for (const day of days) {
    const dayStops = remaining.filter((s) => s.dayId === day.id);
    if (day.id === targetDayId) {
      const insertAt =
        targetIndexInDay !== undefined
          ? Math.max(0, Math.min(targetIndexInDay, dayStops.length))
          : dayStops.length;
      const merged = [...dayStops];
      merged.splice(insertAt, 0, updatedStop);
      result.push(...merged);
      inserted = true;
    } else {
      result.push(...dayStops);
    }
  }

  if (!inserted) {
    result.push(updatedStop);
  }

  return result;
}

export function removeStopAndCleanup(
  stops: RoadTripStop[],
  stopId: string
): RoadTripStop[] {
  return stops.filter((s) => s.id !== stopId);
}

/**
 * Formats milliseconds into compact human drive times ("1h 42m", "38 min", "< 1 min").
 */
export function formatDuration(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) {
    return '0 min';
  }
  const totalMinutes = Math.round(durationMillis / 60000);
  if (totalMinutes < 1) return '< 1 min';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} hr`;
  return `${hours} hr ${minutes} min`;
}

/**
 * Formats distance in meters into miles or kilometers with fixed precision.
 */
export function formatDistance(meters: number, unit: DistanceUnit): string {
  if (!Number.isFinite(meters) || meters <= 0) {
    return unit === 'mi' ? '0 mi' : '0 km';
  }
  if (unit === 'mi') {
    const miles = meters / 1609.344;
    return miles >= 100 ? `${Math.round(miles)} mi` : `${miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

/**
 * Produces a deterministic primitive string key for Route.computeRoutes caching/dedup.
 */
export function buildRouteRequestKey(stops: RoadTripStop[]): string {
  if (stops.length < 2) return '';
  return stops
    .map(
      (s) =>
        `${s.placeId || s.id}@${s.location.lat.toFixed(5)},${s.location.lng.toFixed(5)}`
    )
    .join('->');
}

/**
 * Maps normalized provider route legs to consecutive stop pairs.
 */
export function mapRouteLegsToPairs(
  stops: RoadTripStop[],
  legs: Array<{
    distanceMeters?: number | null;
    durationMillis?: number | null;
  }>
): RouteLegSummary[] {
  if (stops.length < 2 || legs.length === 0) return [];
  const count = Math.min(stops.length - 1, legs.length);
  const summaries: RouteLegSummary[] = [];

  for (let i = 0; i < count; i++) {
    const leg = legs[i];
    summaries.push({
      legIndex: i,
      fromStopId: stops[i].id,
      toStopId: stops[i + 1].id,
      distanceMeters: Number(leg.distanceMeters ?? 0),
      durationMillis: Number(leg.durationMillis ?? 0),
    });
  }

  return summaries;
}

/**
 * Computes per-day and total trip drive metrics.
 * Each leg is attributed to the day of its destination stop so sum(days) === total.
 */
export function computeDaySummaries(
  days: TripDay[],
  stops: RoadTripStop[],
  legs: RouteLegSummary[]
): TripSummary {
  const byDay: Record<string, DaySummary> = {};
  const stopById: Record<string, RoadTripStop> = {};

  for (const day of days) {
    byDay[day.id] = {
      dayId: day.id,
      stopCount: 0,
      driveDurationMillis: 0,
      driveDistanceMeters: 0,
    };
  }

  for (const stop of stops) {
    stopById[stop.id] = stop;
    if (byDay[stop.dayId]) {
      byDay[stop.dayId].stopCount += 1;
    }
  }

  let totalDurationMillis = 0;
  let totalDistanceMeters = 0;

  for (const leg of legs) {
    totalDurationMillis += leg.durationMillis;
    totalDistanceMeters += leg.distanceMeters;

    const toStop = stopById[leg.toStopId];
    if (toStop && byDay[toStop.dayId]) {
      byDay[toStop.dayId].driveDurationMillis += leg.durationMillis;
      byDay[toStop.dayId].driveDistanceMeters += leg.distanceMeters;
    }
  }

  return {
    totalStops: stops.length,
    totalDays: days.length,
    totalDurationMillis,
    totalDistanceMeters,
    byDay,
  };
}

/**
 * Generates a clean markdown itinerary for export or clipboard copy.
 */
export function exportTripToMarkdown(
  trip: RoadTrip,
  legs: RouteLegSummary[],
  unit: DistanceUnit
): string {
  const summary = computeDaySummaries(trip.days, trip.stops, legs);
  const legByToStopId: Record<string, RouteLegSummary> = {};
  for (const leg of legs) {
    legByToStopId[leg.toStopId] = leg;
  }

  const tripCategoryMeta = TRIP_CATEGORY_META[normalizeTripCategory(trip.category)];

  const lines: string[] = [];
  lines.push(`# ${trip.name}`);
  lines.push(`Category: ${tripCategoryMeta.label}`);
  if (trip.subtitle) lines.push(trip.subtitle);
  lines.push(
    `Total: ${summary.totalStops} stops · ${formatDuration(summary.totalDurationMillis)} · ${formatDistance(summary.totalDistanceMeters, unit)}`
  );
  lines.push('');

  for (const day of trip.days) {
    const dayStops = trip.stops.filter((s) => s.dayId === day.id);
    const dayMetrics = summary.byDay[day.id];
    const stopLabel = dayStops.length === 1 ? 'stop' : 'stops';
    lines.push(
      `## Day ${day.dayNumber}: ${day.title} (${dayStops.length} ${stopLabel} · ${formatDuration(dayMetrics?.driveDurationMillis ?? 0)} · ${formatDistance(dayMetrics?.driveDistanceMeters ?? 0, unit)})`
    );
    if (day.subtitle) lines.push(day.subtitle);
    lines.push('');

    dayStops.forEach((stop) => {
      const globalIndex = trip.stops.findIndex((s) => s.id === stop.id) + 1;
      const incomingLeg = legByToStopId[stop.id];
      if (incomingLeg) {
        lines.push(
          `  -> Drive: ${formatDuration(incomingLeg.durationMillis)} (${formatDistance(incomingLeg.distanceMeters, unit)})`
        );
      }
      const stopCategoryLabel =
        STOP_CATEGORY_META[normalizeStopCategory(stop.category)].label;
      lines.push(
        `${globalIndex}. **${stop.name}** [${stopCategoryLabel}] (${stop.address})${stop.bestTime ? ` — Best time: ${stop.bestTime}` : ''}`
      );
      if (stop.scenicNotes.trim()) {
        lines.push(`   Scenic note: ${stop.scenicNotes.trim()}`);
      }
    });
    lines.push('');
  }

  return lines.join('\n');
}
