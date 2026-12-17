import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRouteRequestKey,
  computeDaySummaries,
  exportTripToMarkdown,
  formatDistance,
  formatDuration,
  isCacheValid,
  mapRouteLegsToPairs,
  moveStopToDay,
  normalizeStopsByDayOrder,
  reorderStops,
  THIRTY_DAYS_MS,
} from './tripLogic';
import {
  filterStarterTemplatesByCategory,
  getDefaultStopCategoryForTrip,
  normalizeStopCategory,
  normalizeTripCategory,
} from './categories';
import {
  buildInsightsContextKey,
  normalizeGeneratedTemplate,
  validateGenerateTripInput,
} from './aiHelpers';
import { STARTER_TRIP_TEMPLATES } from '../data/starterTrips';
import type { RoadTrip, RoadTripStop, TripDay } from '../types/trip';

const DAYS: TripDay[] = [
  { id: 'd1', dayNumber: 1, title: 'Coastal Headlands', subtitle: 'North to south' },
  { id: 'd2', dayNumber: 2, title: 'Redwood Ridge', subtitle: 'Mountain pass' },
];

function makeStop(
  id: string,
  dayId: string,
  lat: number,
  lng: number,
  name = `Stop ${id}`
): RoadTripStop {
  return {
    id,
    dayId,
    placeId: `place_${id}`,
    name,
    address: `NH 66, ${id}`,
    location: { lat, lng },
    category: 'scenic-overlook',
    scenicNotes: `Scenic view at ${id}`,
    bestTime: 'Golden hour',
    cachedAt: 1_700_000_000_000,
  };
}

test('reorderStops moves a stop forward and backward without mutating original array', () => {
  const stops = [
    makeStop('a', 'd1', 18.7, 73.4),
    makeStop('b', 'd1', 17.9, 73.6),
    makeStop('c', 'd2', 17.1, 73.2),
  ];

  const movedForward = reorderStops(stops, 0, 2);
  assert.deepEqual(
    movedForward.map((s) => s.id),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    stops.map((s) => s.id),
    ['a', 'b', 'c']
  );

  const movedBackward = reorderStops(movedForward, 2, 0);
  assert.deepEqual(
    movedBackward.map((s) => s.id),
    ['a', 'b', 'c']
  );
});

test('moveStopToDay moves stop between days and keeps global day ordering consistent', () => {
  const stops = [
    makeStop('a', 'd1', 18.7, 73.4),
    makeStop('b', 'd1', 17.9, 73.6),
    makeStop('c', 'd2', 17.1, 73.2),
    makeStop('d', 'd2', 16.0, 73.4),
  ];

  const updated = moveStopToDay(stops, DAYS, 'a', 'd2', 1);
  assert.deepEqual(
    updated.map((s) => `${s.id}:${s.dayId}`),
    ['b:d1', 'c:d2', 'a:d2', 'd:d2']
  );

  const normalized = normalizeStopsByDayOrder(
    [stops[3], stops[0], stops[2], stops[1]],
    DAYS
  );
  assert.deepEqual(
    normalized.map((s) => s.dayId),
    ['d1', 'd1', 'd2', 'd2']
  );
});

test('formatDuration and formatDistance format units accurately', () => {
  assert.equal(formatDuration(0), '0 min');
  assert.equal(formatDuration(20_000), '< 1 min');
  assert.equal(formatDuration(45 * 60_000), '45 min');
  assert.equal(formatDuration(120 * 60_000), '2 hr');
  assert.equal(formatDuration(102 * 60_000), '1 hr 42 min');

  assert.equal(formatDistance(1609.344 * 12.4, 'mi'), '12.4 mi');
  assert.equal(formatDistance(1609.344 * 145.6, 'mi'), '146 mi');
  assert.equal(formatDistance(24_500, 'km'), '24.5 km');
  assert.equal(formatDistance(152_400, 'km'), '152 km');
});

test('buildRouteRequestKey produces stable primitive key and handles <2 stops', () => {
  const s1 = makeStop('a', 'd1', 18.700001, 73.400001);
  const s2 = makeStop('b', 'd1', 17.900001, 73.600001);
  assert.equal(buildRouteRequestKey([s1]), '');
  assert.equal(
    buildRouteRequestKey([s1, s2]),
    'place_a@18.70000,73.40000->place_b@17.90000,73.60000'
  );
});

test('mapRouteLegsToPairs and computeDaySummaries accurately sum per-day and total legs', () => {
  const stops = [
    makeStop('a', 'd1', 18.7, 73.4),
    makeStop('b', 'd1', 17.9, 73.6),
    makeStop('c', 'd2', 17.1, 73.2),
  ];

  const legs = mapRouteLegsToPairs(stops, [
    { distanceMeters: 80_000, durationMillis: 3_600_000 },
    { distanceMeters: 45_000, durationMillis: 2_700_000 },
  ]);

  assert.equal(legs.length, 2);
  assert.equal(legs[0].fromStopId, 'a');
  assert.equal(legs[0].toStopId, 'b');
  assert.equal(legs[1].fromStopId, 'b');
  assert.equal(legs[1].toStopId, 'c');

  const summary = computeDaySummaries(DAYS, stops, legs);
  assert.equal(summary.totalStops, 3);
  assert.equal(summary.totalDistanceMeters, 125_000);
  assert.equal(summary.totalDurationMillis, 6_300_000);
  assert.equal(summary.byDay.d1.stopCount, 2);
  assert.equal(summary.byDay.d1.driveDistanceMeters, 80_000);
  assert.equal(summary.byDay.d2.stopCount, 1);
  assert.equal(summary.byDay.d2.driveDistanceMeters, 45_000);
});

test('isCacheValid enforces 30-day cache expiry', () => {
  const now = 1_800_000_000_000;
  assert.equal(isCacheValid(now - 1000, now), true);
  assert.equal(isCacheValid(now - THIRTY_DAYS_MS, now), false);
  assert.equal(isCacheValid(0, now), false);
});

test('exportTripToMarkdown includes trip category, stop categories, legs, and notes', () => {
  const stops = [
    { ...makeStop('a', 'd1', 24.8, 74.6, 'Chittorgarh Fort'), category: 'fort-heritage' as const },
    { ...makeStop('b', 'd2', 25.1, 73.5, 'Kumbhalgarh Fort'), category: 'fort-heritage' as const },
  ];
  const legs = mapRouteLegsToPairs(stops, [
    { distanceMeters: 160_934, durationMillis: 5_400_000 },
  ]);
  const trip: RoadTrip = {
    id: 'trip_1',
    name: 'Mewar Forts Circuit',
    subtitle: 'Aravalli hill forts',
    category: 'fort-heritage',
    days: DAYS,
    stops,
    updatedAt: 1_700_000_000_000,
  };

  const md = exportTripToMarkdown(trip, legs, 'mi');
  assert.match(md, /# Mewar Forts Circuit/);
  assert.match(md, /Category: Forts & Heritage/);
  assert.match(md, /\[Fort \/ Palace \/ Heritage\]/);
  assert.match(md, /Day 1: Coastal Headlands \(1 stop/);
  assert.match(md, /1 hr 30 min \(100\.0 mi\)/);
  assert.match(md, /Scenic note: Scenic view at a/);
});

test('trip and stop category helpers normalize legacy values and filter curated routes', () => {
  assert.equal(normalizeStopCategory('landmark'), 'fort-heritage');
  assert.equal(normalizeStopCategory('wildlife-safari'), 'wildlife-safari');
  assert.equal(normalizeStopCategory('unknown-type'), 'scenic-overlook');

  assert.equal(normalizeTripCategory('wildlife'), 'wildlife');
  assert.equal(normalizeTripCategory(undefined), 'nature');

  assert.equal(getDefaultStopCategoryForTrip('wildlife'), 'wildlife-safari');
  assert.equal(getDefaultStopCategoryForTrip('fort-heritage'), 'fort-heritage');
  assert.equal(getDefaultStopCategoryForTrip('nature'), 'nature-waterfall');

  const wildlifeRoutes = filterStarterTemplatesByCategory(STARTER_TRIP_TEMPLATES, 'wildlife');
  const fortRoutes = filterStarterTemplatesByCategory(STARTER_TRIP_TEMPLATES, 'fort-heritage');
  const natureRoutes = filterStarterTemplatesByCategory(STARTER_TRIP_TEMPLATES, 'nature');

  assert.ok(wildlifeRoutes.length >= 1);
  assert.ok(fortRoutes.length >= 1);
  assert.ok(natureRoutes.length >= 1);
  assert.equal(
    filterStarterTemplatesByCategory(STARTER_TRIP_TEMPLATES, 'all').length,
    STARTER_TRIP_TEMPLATES.length
  );
});

test('AI helper validators and normalizers handle trip context keys and generated templates', () => {
  const emptyValidation = validateGenerateTripInput({
    prompt: '   ',
    startCity: '',
    daysCount: 3,
    category: 'auto',
    pace: 'balanced',
    travelers: 'friends',
  });
  assert.equal(emptyValidation.valid, false);

  const clampedValidation = validateGenerateTripInput({
    prompt: 'Konkan waterfalls and sea forts',
    startCity: 'Pune',
    daysCount: 12,
    category: 'nature',
    pace: 'relaxed',
    travelers: 'couple',
  });
  assert.equal(clampedValidation.valid, true);
  assert.equal(clampedValidation.normalizedDays, 6);

  const normalized = normalizeGeneratedTemplate({
    id: 'ai_1',
    name: 'Pune to Konkan',
    subtitle: 'Waterfalls & forts',
    category: 'fort-heritage',
    days: [{ title: 'Day 1', subtitle: 'Sahyadris' }],
    stops: [
      {
        dayIndex: 5, // out-of-range index should clamp to 0
        searchQuery: 'Raigad Fort Maharashtra India',
        category: 'fort-heritage',
        bestTime: 'Morning',
        scenicNotes: 'Ropeway or steps',
      },
    ],
  });
  assert.ok(normalized);
  assert.equal(normalized.stops[0].dayIndex, 0);
  assert.equal(normalized.category, 'fort-heritage');

  const trip: RoadTrip = {
    id: 't1',
    name: 'Test',
    subtitle: '',
    category: 'wildlife',
    days: DAYS,
    stops: [makeStop('a', 'd1', 20.1, 79.3)],
    updatedAt: 1,
  };
  const keyA = buildInsightsContextKey(trip, 'a');
  const keyNone = buildInsightsContextKey(trip, null);
  assert.notEqual(keyA, keyNone);
  assert.equal(buildInsightsContextKey(null, null), '');
});

import {
  buildGroupShareUrl,
  buildGroupTripPayloadFields,
  generateGroupCode,
  isValidGroupCodeFormat,
  normalizePovStance,
  sanitizeGroupCodeInput,
  validateGroupPovInput,
} from './groupHelpers';

test('group helper code generation, sanitization, and share URL parsing work cleanly', () => {
  const code = generateGroupCode(8);
  assert.equal(code.length, 8);
  assert.equal(isValidGroupCodeFormat(code), true);

  assert.equal(sanitizeGroupCodeInput(' vts7k9m2 '), 'VTS7K9M2');
  assert.equal(
    sanitizeGroupCodeInput('https://vatsaru.app/?group=ab12cd34'),
    'AB12CD34'
  );
  assert.equal(isValidGroupCodeFormat('AB12'), false);
  assert.equal(isValidGroupCodeFormat('AB12CD34'), true);

  assert.equal(
    buildGroupShareUrl('https://vatsaru.app/', 'vts7k9m2'),
    'https://vatsaru.app/?group=VTS7K9M2'
  );
});

test('group POV validator and payload builder normalize stances and strip oversize/invalid values', () => {
  assert.equal(normalizePovStance('must-do'), 'must-do');
  assert.equal(normalizePovStance('unknown-stance'), 'vibe');

  const emptyPov = validateGroupPovInput('   ', 'caution');
  assert.equal(emptyPov.valid, false);

  const validPov = validateGroupPovInput('  Catch sunrise at 6:15 AM!  ', 'scenic-tip');
  assert.equal(validPov.valid, true);
  assert.equal(validPov.cleanStance, 'scenic-tip');
  assert.equal(validPov.cleanComment, 'Catch sunrise at 6:15 AM!');

  const trip: RoadTrip = {
    id: 't_grp',
    name: 'Spiti Group Drive',
    subtitle: 'High passes',
    category: 'mountain',
    days: DAYS,
    stops: [makeStop('a', 'd1', 32.24, 78.03, 'Kaza')],
    updatedAt: 1_700_000_000_000,
  };

  const payload = buildGroupTripPayloadFields(trip);
  assert.equal(payload.name, 'Spiti Group Drive');
  assert.equal(payload.category, 'mountain');
  assert.equal(payload.days.length, 2);
  assert.equal(payload.stops.length, 1);
  assert.equal(payload.stops[0].name, 'Kaza');
});

